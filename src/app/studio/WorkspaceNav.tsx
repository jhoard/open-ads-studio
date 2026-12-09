import "./workspace-navigation.css";

export function WorkspaceNav({ current }: { current: "ads" | "packaging" }) {
  return <header className="studio-topbar">
    <p className="studio-wordmark" aria-label="Open Ads Studio">Open Ads<span className="wordmark-dot" aria-hidden="true">.</span><span className="studio-wordmark-detail" aria-hidden="true">Studio</span></p>
    <nav className="studio-switcher" aria-label="Studios">
      <a href="/" aria-current={current === "ads" ? "page" : undefined}>Product ads</a>
      <a href="/packaging" aria-current={current === "packaging" ? "page" : undefined}>Packaging</a>
    </nav>
  </header>;
}
