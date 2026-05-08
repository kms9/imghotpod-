import { resolveImageUrl } from "../lib/assetResolver";
import type { Scene } from "../lib/types";

type SceneRailProps = {
  collapsed: boolean;
  scenes: Scene[];
  selectedSceneId: string;
  startSceneId: string;
  onToggleCollapsed: () => void;
  onSelectScene: (sceneId: string) => void;
};

export function SceneRail({
  collapsed,
  scenes,
  selectedSceneId,
  startSceneId,
  onToggleCollapsed,
  onSelectScene
}: SceneRailProps) {
  return (
    <aside className={collapsed ? "scene-rail scene-rail--collapsed" : "scene-rail"} aria-label="Scene 列表">
      <div className="panel-heading">
        {collapsed ? null : <span>Scenes</span>}
        {collapsed ? null : <strong>{scenes.length}</strong>}
        <button
          aria-label={collapsed ? "展开 Scene 列表" : "收起 Scene 列表"}
          className="scene-rail__toggle"
          onClick={onToggleCollapsed}
          title={collapsed ? "展开 Scene 列表" : "收起 Scene 列表"}
          type="button"
        >
          {collapsed ? "›" : "‹"}
        </button>
      </div>
      {collapsed ? null : (
        <div className="scene-list">
          {scenes.map((scene) => (
            <button
              className={scene.id === selectedSceneId ? "scene-row scene-row--active" : "scene-row"}
              key={scene.id}
              onClick={() => onSelectScene(scene.id)}
              type="button"
            >
              <img alt={scene.image.alt ?? scene.name} src={resolveImageUrl(scene.image.url)} />
              <span className="scene-row__body">
                <span className="scene-row__name">{scene.name}</span>
                <span className="scene-row__meta">
                  Scene {String(scene.order).padStart(2, "0")} · {scene.anchors.length} 锚点
                  {scene.id === startSceneId ? " · 起始" : ""}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
