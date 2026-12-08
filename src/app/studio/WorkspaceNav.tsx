export function WorkspaceNav({ current }: { current: "ads" | "packaging" }) {
  return <div className="workspace-nav" aria-label="Studios">
    <a href="/" aria-current={current === "ads" ? "page" : undefined}>Product ads</a>
    <a href="/packaging" aria-current={current === "packaging" ? "page" : undefined}>Packaging concepts</a>
  </div>;
}
