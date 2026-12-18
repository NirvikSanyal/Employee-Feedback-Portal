// Links the seeded profiles to Supabase Auth without exposing an admin key to the client.
const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '')
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
if (!baseUrl || !secret) throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in backend/.env.local first.')

const headers = { apikey: secret, Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }
async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers: { ...headers, ...options.headers }, signal: AbortSignal.timeout(15000) })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(`Provisioning request failed (${response.status}) for ${path.split('?')[0]}. Check the project configuration and run the migrations and seed first.`)
  return body
}

const profiles = await request('/rest/v1/profiles?select=id,username,role,auth_user_id&order=id')
if (!Array.isArray(profiles) || !profiles.length) throw new Error('No profiles found. Run the SQL migrations and seed first.')

// Read existing users so retrying an interrupted run does not duplicate accounts.
const users = []
for (let page = 1; ; page++) {
  const result = await request(`/auth/v1/admin/users?page=${page}&per_page=100`)
  if (!Array.isArray(result?.users)) throw new Error('The Auth user list could not be read.')
  users.push(...result.users)
  if (result.users.length < 100) break
}

for (const profile of profiles) {
  const email = `${profile.username}@cadence.example.com`
  let user = users.find(candidate => candidate.email?.toLowerCase() === email)
  if (profile.auth_user_id) {
    console.log(`Already linked: ${profile.username}`)
    continue
  }
  if (!user) {
    const created = await request('/auth/v1/admin/users', {
      method: 'POST', body: JSON.stringify({
        email, email_confirm: true,
        password: profile.role === 'manager' ? process.env.DEMO_MANAGER_PASSWORD || 'manager123' : process.env.DEMO_EMPLOYEE_PASSWORD || 'employee123',
        app_metadata: { cadence_profile_id: profile.id },
      }),
    })
    user = created.user || created
    if (!user.id) throw new Error(`Auth did not return an ID for ${profile.username}.`)
    users.push(user)
  }
  // Refuse to attach an unrelated pre-existing account with the same email.
  if (user.app_metadata?.cadence_profile_id !== profile.id) {
    throw new Error(`An unrelated account already uses the demo email for ${profile.username}. No profile was linked.`)
  }
  const params = new URLSearchParams({ id: `eq.${profile.id}`, auth_user_id: 'is.null' })
  const updated = await request(`/rest/v1/profiles?${params}`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ auth_user_id: user.id }),
  })
  if (!Array.isArray(updated) || updated.length !== 1) throw new Error(`Profile linking failed for ${profile.username}. Retry after checking its current assignment.`)
  console.log(`Linked: ${profile.username}`)
}
console.log('Demo provisioning complete. No existing passwords were reset.')
