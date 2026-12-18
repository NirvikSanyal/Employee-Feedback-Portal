export function PageHeader({ title, description }: { title: string; description: string }) {
  return <div><h1>{title}</h1><p className="lede">{description}</p></div>
}
