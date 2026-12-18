-- Run after both migrations, against a prototype project.
-- Existing profiles and reviews are preserved on conflict.
insert into public.profiles(id, username, name, title, role, manager_id)
values ('m01', 'priya', 'Priya Raman', 'Engineering Manager', 'manager', null)
on conflict (id) do nothing;

insert into public.profiles(id, username, name, title, role, manager_id) values
('e01', 'arjun', 'Arjun Mehta', 'Frontend Engineer', 'employee', 'm01'),
('e02', 'ananya', 'Ananya Iyer', 'Product Designer', 'employee', 'm01'),
('e03', 'rohan', 'Rohan Das', 'QA Analyst', 'employee', 'm01'),
('e04', 'meera', 'Meera Kapoor', 'Backend Engineer', 'employee', 'm01'),
('e05', 'kabir', 'Kabir Sen', 'DevOps Engineer', 'employee', 'm01'),
('e06', 'isha', 'Isha Banerjee', 'Frontend Engineer', 'employee', 'm01'),
('e07', 'vikram', 'Vikram Rao', 'Data Analyst', 'employee', 'm01'),
('e08', 'sana', 'Sana Qureshi', 'Backend Engineer', 'employee', 'm01'),
('e09', 'dev', 'Dev Malhotra', 'Mobile Engineer', 'employee', 'm01'),
('e10', 'tara', 'Tara Fernandes', 'Content Designer', 'employee', 'm01'),
('e11', 'nikhil', 'Nikhil Bose', 'Backend Engineer', 'employee', 'm01'),
('e12', 'zoya', 'Zoya Khan', 'Product Analyst', 'employee', 'm01'),
('e13', 'aditya', 'Aditya Nair', 'Mobile Engineer', 'employee', 'm01'),
('e14', 'riya', 'Riya Ghosh', 'QA Engineer', 'employee', 'm01'),
('e15', 'karan', 'Karan Gill', 'Site Reliability Engineer', 'employee', 'm01'),
('e16', 'neha', 'Neha Pillai', 'UX Researcher', 'employee', 'm01'),
('e17', 'samir', 'Samir Joshi', 'Full Stack Engineer', 'employee', 'm01'),
('e18', 'lakshmi', 'Lakshmi Menon', 'Technical Writer', 'employee', 'm01'),
('e19', 'farhan', 'Farhan Ali', 'Security Engineer', 'employee', 'm01'),
('e20', 'diya', 'Diya Chatterjee', 'Support Engineer', 'employee', 'm01')
on conflict (id) do nothing;

with sample(employee_id, month_offset, output_quality, attendance, teamwork, comment) as (values
('e01', -3, 3, 4, 3, 'Solid month on the checkout redesign, though two pull requests needed a second review round for missed edge cases. You were on time for every standup. Pairing on shared components would help.'),
('e01', -2, 4, 4, 3, 'Fewer review rounds this month and the cart fixes shipped cleanly. Reliable and present as usual. Raise questions earlier during the design hand-off next month.'),
('e01', -1, 4, 5, 4, 'Strong delivery on the performance work. You covered on-call when Kabir was out. You started pairing with Isha on the form library; keep that going.'),
('e02', -3, 5, 4, 4, 'The onboarding research was excellent: clear findings and useful prototypes. You missed one client call without notice. Very generous with feedback in design crits.'),
('e02', -2, 4, 3, 5, 'Good work on the settings redesign, though the spec reached engineering late. Several late starts on standup days this month. You mentored the new intern closely.'),
('e02', -1, 4, 3, 4, 'Specs were on time and well annotated. Late starts happened twice more; let us talk about whether the standup time works for you. Collaboration with the frontend team was smooth.'),
('e03', -3, 2, 5, 3, 'Regression testing missed two issues that reached production. You are dependable and always available. Add clearer reproduction steps to bug reports next month.'),
('e03', -2, 3, 5, 3, 'Better coverage this month, with no escaped defects from the payments release. Consistent attendance. Try joining sprint review to flag risks earlier.'),
('e03', -1, 3, 5, 4, 'Test plans now include edge cases from support tickets. Reliable as ever. You ran a useful bug bash with design. Next, start automating the smoke suite.')
), dated as (
  select *, (date_trunc('month', now() at time zone 'Asia/Kolkata') + make_interval(months => month_offset))::date as review_month
  from sample
)
insert into public.reviews(id, employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment, created_at)
select md5('cadence-sample-' || employee_id || '-' || review_month::text)::uuid,
  employee_id, 'm01', review_month, output_quality, attendance, teamwork, comment,
  (review_month + interval '27 days 10 hours') at time zone 'Asia/Kolkata'
from dated
on conflict (employee_id, review_month) do nothing;
