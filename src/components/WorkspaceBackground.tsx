import workspace from "@/assets/liquid-glass-workspace.jpg";

export function WorkspaceBackground() {
  return <div className="workspace-backdrop" aria-hidden="true"><img src={workspace} alt="" width={1920} height={1088} /></div>;
}