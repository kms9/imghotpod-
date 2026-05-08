import type { ReactNode } from "react";

import { resolveImageUrl } from "../lib/assetResolver";
import { createSceneAction } from "../lib/project";
import type { Anchor, AnchorAction, HotspotRegion, InteractiveMapProject, Scene, ValidationIssue } from "../lib/types";

type InspectorPanelProps = {
  project: InteractiveMapProject;
  scene: Scene | undefined;
  anchor: Anchor | undefined;
  validationErrors: ValidationIssue[];
  onAnchorChange: (patch: Partial<Anchor>) => void;
  onDeleteAnchor: () => void;
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function numberValue(value: number | undefined): string {
  return value === undefined ? "" : String(value);
}

function parseRequiredNumber(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseOptionalNumber(value: string): number | undefined {
  if (!value.trim()) {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function ActionFields({
  project,
  action,
  onChange
}: {
  project: InteractiveMapProject;
  action: AnchorAction;
  onChange: (action: AnchorAction) => void;
}) {
  if (action.type !== "scene") {
    return (
      <button onClick={() => onChange(createSceneAction(project.startSceneId))} type="button">
        转为图片跳转
      </button>
    );
  }

  const targetScene = project.scenes.find((scene) => scene.id === action.targetSceneId);
  return (
    <>
      <Field label="目标图片">
        <select
          value={action.targetSceneId}
          onChange={(event) =>
            onChange({
              ...action,
              targetSceneId: event.target.value,
              focusAnchorId: undefined
            })
          }
        >
          {project.scenes.map((scene) => (
            <option key={scene.id} value={scene.id}>
              Scene {String(scene.order).padStart(2, "0")} · {scene.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="聚焦锚点">
        <select
          value={action.focusAnchorId ?? ""}
          onChange={(event) =>
            onChange({
              ...action,
              focusAnchorId: event.target.value || undefined
            })
          }
        >
          <option value="">整图显示</option>
          {targetScene?.anchors.map((targetAnchor) => (
            <option key={targetAnchor.id} value={targetAnchor.id}>
              {targetAnchor.title || targetAnchor.id}
            </option>
          ))}
        </select>
      </Field>
      <div className="scene-picker" aria-label="选择跳转图片">
        {project.scenes.map((scene) => (
          <button
            className={scene.id === action.targetSceneId ? "scene-picker__item scene-picker__item--active" : "scene-picker__item"}
            key={scene.id}
            onClick={() =>
              onChange({
                ...action,
                targetSceneId: scene.id,
                focusAnchorId: undefined
              })
            }
            type="button"
          >
            <img alt={scene.image.alt ?? scene.name} src={resolveImageUrl(scene.image.url)} />
            <span>Scene {String(scene.order).padStart(2, "0")}</span>
          </button>
        ))}
      </div>
    </>
  );
}

export function InspectorPanel({
  project,
  scene,
  anchor,
  validationErrors,
  onAnchorChange,
  onDeleteAnchor
}: InspectorPanelProps) {
  const sceneErrors = validationErrors.filter((error) => (scene ? error.path.includes(`scenes.${scene.order - 1}`) : true));

  const updateAnchorPoint = (x: number, y: number) => {
    if (!anchor?.region) {
      onAnchorChange({ x, y });
      return;
    }

    const nextRegion = {
      ...anchor.region,
      x: Math.round(x - anchor.region.width / 2),
      y: Math.round(y - anchor.region.height / 2)
    };

    onAnchorChange({
      region: nextRegion,
      x: Math.round(nextRegion.x + nextRegion.width / 2),
      y: Math.round(nextRegion.y + nextRegion.height / 2)
    });
  };

  const updateRegion = (patch: Partial<HotspotRegion>) => {
    if (!anchor?.region) {
      return;
    }

    const nextRegion = {
      ...anchor.region,
      ...patch
    };

    onAnchorChange({
      region: nextRegion,
      x: Math.round(nextRegion.x + nextRegion.width / 2),
      y: Math.round(nextRegion.y + nextRegion.height / 2)
    });
  };

  return (
    <aside className="inspector" aria-label="属性面板">
      <div className="panel-heading">
        <span>Inspector</span>
        <strong>{validationErrors.length}</strong>
      </div>

      {!anchor ? (
        <div className="inspector-empty">
          <div className="metric-row">
            <span>当前 Scene</span>
            <strong>{scene ? String(scene.order).padStart(2, "0") : "-"}</strong>
          </div>
          <div className="metric-row">
            <span>图片尺寸</span>
            <strong>{scene ? `${scene.image.width}×${scene.image.height}` : "-"}</strong>
          </div>
          <div className="metric-row">
            <span>锚点数量</span>
            <strong>{scene?.anchors.length ?? 0}</strong>
          </div>
        </div>
      ) : (
        <div className="inspector-form">
          <Field label="标题">
            <input value={anchor.title} onChange={(event) => onAnchorChange({ title: event.target.value })} />
          </Field>
          <Field label="描述">
            <textarea
              rows={3}
              value={anchor.description}
              onChange={(event) => onAnchorChange({ description: event.target.value })}
            />
          </Field>
          <div className="field-grid">
            <Field label="X">
              <input
                type="number"
                value={anchor.x}
                onChange={(event) => updateAnchorPoint(parseRequiredNumber(event.target.value, anchor.x), anchor.y)}
              />
            </Field>
            <Field label="Y">
              <input
                type="number"
                value={anchor.y}
                onChange={(event) => updateAnchorPoint(anchor.x, parseRequiredNumber(event.target.value, anchor.y))}
              />
            </Field>
          </div>
          {anchor.region ? (
            <>
              <div className="section-title">Hotspot</div>
              <div className="field-grid">
                <Field label="区域 X">
                  <input
                    type="number"
                    value={anchor.region.x}
                    onChange={(event) => updateRegion({ x: parseRequiredNumber(event.target.value, anchor.region?.x ?? 0) })}
                  />
                </Field>
                <Field label="区域 Y">
                  <input
                    type="number"
                    value={anchor.region.y}
                    onChange={(event) => updateRegion({ y: parseRequiredNumber(event.target.value, anchor.region?.y ?? 0) })}
                  />
                </Field>
              </div>
              <div className="field-grid">
                <Field label="宽">
                  <input
                    min={1}
                    type="number"
                    value={anchor.region.width}
                    onChange={(event) =>
                      updateRegion({ width: parseRequiredNumber(event.target.value, anchor.region?.width ?? 1) })
                    }
                  />
                </Field>
                <Field label="高">
                  <input
                    min={1}
                    type="number"
                    value={anchor.region.height}
                    onChange={(event) =>
                      updateRegion({ height: parseRequiredNumber(event.target.value, anchor.region?.height ?? 1) })
                    }
                  />
                </Field>
              </div>
            </>
          ) : null}
          <div className="field-grid">
            <Field label="Zoom">
              <input
                type="number"
                value={numberValue(anchor.zoom)}
                onChange={(event) => onAnchorChange({ zoom: parseOptionalNumber(event.target.value) })}
              />
            </Field>
            <Field label="大小">
              <input
                min={12}
                max={34}
                type="number"
                value={anchor.style.size}
                onChange={(event) =>
                  onAnchorChange({
                    style: {
                      ...anchor.style,
                      size: parseRequiredNumber(event.target.value, anchor.style.size)
                    }
                  })
                }
              />
            </Field>
          </div>
          <div className="field-grid">
            <Field label="最小可见">
              <input
                type="number"
                value={numberValue(anchor.visibleMinZoom)}
                onChange={(event) => onAnchorChange({ visibleMinZoom: parseOptionalNumber(event.target.value) })}
              />
            </Field>
            <Field label="最大可见">
              <input
                type="number"
                value={numberValue(anchor.visibleMaxZoom)}
                onChange={(event) => onAnchorChange({ visibleMaxZoom: parseOptionalNumber(event.target.value) })}
              />
            </Field>
          </div>
          <Field label="颜色">
            <input
              type="color"
              value={anchor.style.color}
              onChange={(event) =>
                onAnchorChange({
                  style: {
                    ...anchor.style,
                    color: event.target.value
                  }
                })
              }
            />
          </Field>

          <div className="section-title">图片跳转</div>
          <ActionFields
            action={anchor.action}
            onChange={(action) => onAnchorChange({ action })}
            project={project}
          />

          <button className="danger-button" onClick={onDeleteAnchor} type="button">
            删除锚点
          </button>
        </div>
      )}

      <div className="validation-list">
        <div className="section-title">Validation</div>
        {sceneErrors.length === 0 ? (
          <p className="empty-copy">无错误</p>
        ) : (
          sceneErrors.slice(0, 9).map((error) => (
            <div className="validation-item" key={`${error.code}-${error.path}-${error.message}`}>
              <strong>{error.code}</strong>
              <span>{error.message}</span>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
