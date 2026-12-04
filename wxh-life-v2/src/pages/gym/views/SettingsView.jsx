import { useRef } from 'react';
import { Download } from '../../../icons';
import { useIsDesktop } from '../../../hooks/useMediaQuery';
import CustomListCard from '../components/CustomListCard';

export default function SettingsView({ entries, custom, onSaveCustom }) {
  const isDesktop = useIsDesktop();
  const fileInputRef = useRef(null);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ entries, custom }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wxh-workout-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (parsed.custom) {
          onSaveCustom({
            cardio: mergeByName(custom.cardio, parsed.custom.cardio || []),
            strength: mergeByName(custom.strength, parsed.custom.strength || []),
            locations: mergeByName(custom.locations, parsed.custom.locations || []),
          });
        }
      } catch (error) {
        window.alert(error.message);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const pad = isDesktop ? 20 : 22;
  const gap = isDesktop ? 16 : 14;

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap }}>
      {/* 数据管理 */}
      <div className="card" style={{ padding: pad }}>
        <SectionHeader label="Data" title="我的数据" />

        <div
          className="flex items-center justify-between flex-wrap gap-4"
          style={{ paddingBottom: isDesktop ? 16 : 18, borderBottom: '1px solid var(--line)', marginBottom: isDesktop ? 16 : 18 }}
        >
          <div>
            <div className="display font-bold" style={{ fontSize: 'var(--fs-3xl)', lineHeight: 1 }}>
              {entries.length}
            </div>
            <div className="mono mt-1" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-soft)' }}>
              条训练记录
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => fileInputRef.current?.click()}
              style={{ minHeight: isDesktop ? 42 : 48, fontSize: 'var(--fs-sm)' }}
            >
              <Download size={15} style={{ transform: 'rotate(180deg)' }} />
              导入
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={exportJson}
              style={{ minHeight: isDesktop ? 42 : 48, fontSize: 'var(--fs-sm)' }}
            >
              <Download size={15} />
              导出
            </button>
            <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={importJson} />
          </div>
        </div>

        <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)', lineHeight: 1.65 }}>
          ☁️ 数据保存在云端，登录同一账号即可多设备同步。导出 JSON 可作为本地备份。
        </div>
      </div>

      {/* 自定义预设 */}
      <CustomListCard
        title="自定义有氧项目"
        items={custom.cardio}
        empty="还没有自定义项目。在「记录」页点「+ 新项目」添加后会出现在这里。"
        onChange={(cardio) => onSaveCustom({ ...custom, cardio })}
      />
      <CustomListCard
        title="自定义无氧动作"
        items={custom.strength}
        empty="还没有自定义动作。在「记录」页点「+ 新动作」添加。"
        onChange={(strength) => onSaveCustom({ ...custom, strength })}
      />
      <CustomListCard
        title="自定义场地"
        items={custom.locations}
        empty="还没有自定义场地。在「记录」页的更多选项里添加。"
        onChange={(locations) => onSaveCustom({ ...custom, locations })}
      />

      {/* 关于 */}
      <div className="card" style={{ padding: pad }}>
        <SectionHeader label="About" title="关于" />
        <div style={{ fontSize: 'var(--fs-base)', color: 'var(--ink-soft)', lineHeight: 1.7 }}>
          专注的个人运动记录工具。数据存储于云端，多设备同步，建议定期在「大厅 · 数据备份」导出留档。
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ label, title }) {
  const isDesktop = useIsDesktop();
  return (
    <div className="mb-4">
      <div className="label" style={{ color: 'var(--ink-faint)' }}>
        {label}
      </div>
      <div className="display font-semibold" style={{ fontSize: 'var(--fs-lg)', marginTop: 3 }}>
        {title}
      </div>
    </div>
  );
}

function mergeByName(current, incoming) {
  const map = new Map();
  [...current, ...incoming].forEach((item) => map.set(item.name || item.label, item));
  return Array.from(map.values());
}
