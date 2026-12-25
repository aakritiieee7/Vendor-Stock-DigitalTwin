// tone: "red" | "amber" | "green" | "blue"
export default function Badge({ tone = "green", children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
