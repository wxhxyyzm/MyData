import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Sparkles, X } from '../../icons';
import { useIsDesktop } from '../../hooks/useMediaQuery';
import { DIARY_FIELDS, DIARY_FIELD_HINTS, MOOD_OPTIONS, saveEntry } from './api';
import { summarizeToTemplate } from '../../lib/llm';
import { localOrganize } from '../../lib/localOrganize';
import { todayStr } from '../../lib/utils';
import { sheetScroll, useKeyboardInset } from '../../lib/mobile';

// 示例素材：模拟真实口语化、无标点、跳跃的输入风格，用来一键试用「整理成模板」
const SAMPLE_TEXT = `今天起晚了快九点 昨晚两点多才睡 刷视频停不下来

早上没吃 到公司楼下买了个包子和豆浆 中午点的外卖黄焖鸡 那个鸡好咸 晚上回来煮了包泡面加个蛋

上午被拉去开那个周会 无聊死了 听他们扯了俩小时 下午一直在改那个bug 就是日期老算错 原来是时区的事 toISOString会把时间往前挪一天 改成用本地时间取年月日就好了 这个算今天最大的收获

看到一句话挺好的 大概是说焦虑的反面是具体 忘了在哪看的

晚上去健身房练了腿 深蹲 大概四十分钟 累死

还有个事 猫今天吐了 有点担心 明天要不要带去看看

地铁上看了一会儿kindle 那本置身事内 看到讲分税制那块

开心的事 晚上回家路上月亮特别圆

忘了给朋友回消息 他昨天问我那个事 明天一定记得`;

/**
 * 写日记 / 编辑日记编辑器。
 * 设计：
 * - 桌面端两栏：左侧写「原始手记」+ 常驻「今日可记清单」对照；右侧「整理结果」始终展示 11 个栏目，
 *   AI 整理时实时把文字填进对应栏目，让你一眼看到"AI 把我的文字整理到了哪一栏"。
 * - 整理过程有明确反馈：进度条 + 已秒级跳动的计时 + 已填 N/11；完成后给出回执（填入项数 / 用时 / 模型名），
 *   解决"不知道什么时候成功"的问题。
 * - 移动端单栏：写作清单可折叠，整理结果固定在下方；整屏 + 顶部保存键 + visualViewport 键盘避让（不被遮挡）。
 */
export default function DiaryEditor({ initial, entries = [], onClose, onSaved }) {
  const isDesktop = useIsDesktop();

  const [entryDate, setEntryDate] = useState(initial?.entry_date || todayStr());
  const [rawText, setRawText] = useState(initial?.raw_text || '');
  const [structured, setStructured] = useState(initial?.structured || {});
  const [mood, setMood] = useState(initial?.mood || '');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showGuide, setShowGuide] = useState(false); // 移动端写作清单折叠
  const [elapsedMs, setElapsedMs] = useState(0); // 整理已耗时（跳动显示，感知"还在跑"）
  const [finishInfo, setFinishInfo] = useState(null); // 整理完成回执 {count, modelId, elapsedMs, promptChars, answerChars, local}

  const abortRef = useRef(null);
  const tickRef = useRef(null);
  const resultRef = useRef(null); // 整理结果区，移动端整理完自动滚过去

  // 移动端软键盘避让（与项目内其它弹窗共用同一套逻辑）
  const kbOffset = useKeyboardInset(isDesktop);

  // 哪些栏目已被填充（AI 或手填），用于高亮
  const filledFields = useMemo(
    () => new Set(DIARY_FIELDS.filter((f) => {
      const v = (structured[f] || '').trim();
      return v && v !== '无';
    })),
    [structured],
  );

  // 从流式文本里尽量提取已完成的 "键":"值" 对，用于实时填入模板
  const extractPartial = (text) => {
    const out = {};
    const re = /"([^"{}]+)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
    let m;
    while ((m = re.exec(text))) {
      out[m[1]] = m[2].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }
    return out;
  };

  const stopTick = () => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
  };

  const handleSummarize = async () => {
    const text = rawText.trim();
    if (!text || generating) return;
    setGenerating(true);
    setError('');
    setFinishInfo(null);
    setElapsedMs(0);

    // 计时：让"还在跑"这件事肉眼可见
    const startedAt = Date.now();
    stopTick();
    tickRef.current = setInterval(() => setElapsedMs(Date.now() - startedAt), 200);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await summarizeToTemplate(text, {
        signal: controller.signal,
        onPartial: (partial) => {
          // 实时把已完成的字段填进模板（合并，避免覆盖其他已填项）
          setStructured((prev) => ({ ...prev, ...extractPartial(partial) }));
        },
      });
      setStructured(result.data);
      const count = DIARY_FIELDS.filter((f) => {
        const v = (result.data[f] || '').trim();
        return v && v !== '无';
      }).length;
      setFinishInfo({
        count,
        modelId: result.modelId,
        elapsedMs: result.elapsedMs,
        promptChars: result.promptChars,
        answerChars: result.answerChars,
      });
    } catch (e) {
      if (e?.name === 'AbortError') return;
      console.error('[diary] 整理失败:', e);
      setError(e?.message || '整理失败，请重试');
    } finally {
      stopTick();
      setGenerating(false);
      abortRef.current = null;
    }
  };

  // 离线兜底：不联网、不用模型，纯本地规则归类（云端不可用时照样能用）
  const handleLocalOrganize = () => {
    const text = rawText.trim();
    if (!text) return;
    const result = localOrganize(text, DIARY_FIELDS);
    const count = DIARY_FIELDS.filter((f) => {
      const v = (result[f] || '').trim();
      return v && v !== '无';
    }).length;
    setStructured(result);
    setError('');
    setGenerating(false);
    setFinishInfo({ count, local: true });
  };

  const handleCancelGenerate = () => {
    abortRef.current?.abort();
    stopTick();
    setGenerating(false);
  };

  // 卸载时清理计时器，避免内存泄漏
  useEffect(() => () => stopTick(), []);

  // 移动端：整理结果在最下方，整理完成后自动滚过去，免得手动翻半天
  useEffect(() => {
    if (isDesktop || !finishInfo || !resultRef.current) return;
    const id = setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => clearTimeout(id);
  }, [finishInfo, isDesktop]);

  const handleSave = async () => {
    if (saving) return;
    const hasRaw = rawText.trim();
    const hasStruct = filledFields.size > 0;
    if (!hasRaw && !hasStruct) {
      setError('先写点什么，或等整理出内容再保存');
      return;
    }
    setSaving(true);
    setError('');
    // 日期可以被用户改（比如今天补记昨天）。若目标日期已经有另一篇，
    // 直接保存会让同一天躺两条记录，所以要拦下来让他去那篇里续写。
    const duplicated = (entries || []).find(
      (e) => e.entry_date === entryDate && String(e.id) !== String(initial?.id ?? ''),
    );
    if (duplicated) {
      setSaving(false);
      setError(`${entryDate} 这天已经有一篇日记了，请在那篇里续写（先把日期改回来）`);
      return;
    }
    // 收集模板字段，丢弃空值
    const cleaned = {};
    DIARY_FIELDS.forEach((f) => {
      const v = (structured[f] || '').trim();
      if (v && v !== '无') cleaned[f] = v;
    });
    try {
      const saved = await saveEntry({
        id: initial?.id,
        entry_date: entryDate,
        raw_text: rawText.trim(),
        structured: cleaned,
        mood: mood.trim(),
      });
      onSaved?.(saved);
    } catch (e) {
      console.error('[diary] 保存失败:', e);
      setError(e?.message || '保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  const updateField = (field, value) => {
    setStructured((prev) => ({ ...prev, [field]: value }));
  };

  // ── 桌面端：居中模态；移动端：整屏 ──
  const overlayStyle = isDesktop
    ? {
        position: 'fixed', inset: 0, zIndex: 70,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(0,0,0,0.34)', padding: 20,
      }
    : {
        position: 'fixed', inset: 0, zIndex: 70,
        background: 'var(--bg)', display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
      };

  const cardStyle = isDesktop
    ? {
        width: '100%', maxWidth: 920, maxHeight: '90vh', minHeight: 0, display: 'flex', flexDirection: 'column',
        background: 'var(--bg-card)', borderRadius: 18, overflow: 'hidden',
        boxShadow: '0 24px 80px rgba(0,0,0,0.22)',
      }
    : { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'var(--bg)' };

  const textareaBase = {
    width: '100%', resize: 'vertical', border: '1px solid var(--line)', borderRadius: 10,
    background: 'var(--bg)', color: 'var(--ink)', fontFamily: 'var(--font-body)',
    fontSize: 'var(--fs-input)', lineHeight: 1.5, padding: 10, outline: 'none',
  };

  // 左侧：手记 + 写作清单
  const leftColumn = (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="flex items-center gap-3" style={{ marginBottom: 12 }}>
        <label className="flex items-center gap-2" style={{ flex: 1 }}>
          <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)' }}>日期</span>
          <input
            type="date"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            className="input"
            style={{ flex: 1, fontSize: 'var(--fs-input)' }}
          />
        </label>
      </div>
      {/* 心情：固定选项标签，便于统计页聚合 */}
      <div style={{ marginBottom: 12 }}>
        <div className="mono" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)', fontWeight: 700, letterSpacing: '.04em', marginBottom: 6 }}>
          {/* 日期可以改（今天补记昨天），标题要跟着走，否则写完看着像「今天的」 */}
          {entryDate === todayStr() ? '今天的心情' : `${entryDate} 的心情`}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {MOOD_OPTIONS.map((o) => {
            const on = mood === o.label;
            return (
              <button
                key={o.label}
                type="button"
                onClick={() => setMood(on ? '' : o.label)}
                style={{
                  border: on ? '1px solid var(--accent)' : '1px solid var(--line)',
                  background: on ? 'var(--accent-soft)' : 'var(--bg-card)',
                  color: on ? 'var(--accent)' : 'var(--ink-soft)',
                  borderRadius: 999, padding: '6px 12px', cursor: 'pointer',
                  fontSize: 'var(--fs-sm)', fontWeight: on ? 600 : 500,
                  fontFamily: 'var(--font-body)',
                }}
              >
                {o.emoji} {o.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
        <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-soft)', fontWeight: 600 }}>
          原始手记
        </div>
        {!rawText.trim() && (
          <button
            type="button"
            onClick={() => setRawText(SAMPLE_TEXT)}
            style={{
              border: 'none', background: 'transparent', color: 'var(--accent)',
              cursor: 'pointer', fontSize: 'var(--fs-xs)', fontWeight: 600, padding: 0,
            }}
          >
            填入示例试试
          </button>
        )}
      </div>
      <textarea
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
        placeholder="把今天发生的事一股脑写下来，整理时交给 AI 提炼成模板；这段原始文字会单独保存，默认不展示。"
        style={{
          ...textareaBase,
          minHeight: isDesktop ? 150 : 130,
          fontSize: 'var(--fs-input)', lineHeight: 1.6,
        }}
      />

      {/* 整理按钮：AI 整理为主，本地规则整理兜底 */}
      <div className="flex items-center gap-2 flex-wrap" style={{ marginTop: 12, marginBottom: 12 }}>
        {generating ? (
          <button type="button" onClick={handleCancelGenerate} className="btn-ghost" style={{ padding: '10px 16px', fontSize: 'var(--fs-base)' }}>
            停止整理
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSummarize}
            disabled={!rawText.trim()}
            className="btn-primary flex items-center gap-1.5"
            style={{ padding: '11px 18px', fontSize: 'var(--fs-base)', opacity: rawText.trim() ? 1 : 0.5 }}
          >
            <Sparkles size={16} /> 整理成模板
          </button>
        )}
        {!generating && rawText.trim() && error && (
          <button
            type="button"
            onClick={handleLocalOrganize}
            className="btn-ghost"
            style={{ padding: '10px 14px', fontSize: 'var(--fs-sm)' }}
            title="整理失败时的退路：不联网，按关键词粗略归类（效果不如 AI，需手动校正）"
          >
            退而求其次：本地整理
          </button>
        )}
        {generating && <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)' }}>AI 正在把文字填进模板…</span>}
      </div>

      {/* 写作清单（常驻对照，移动端可折叠） */}
      {isDesktop ? (
        <div
          style={{
            background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 12,
            padding: 12, marginTop: 2,
          }}
        >
          <div className="mono" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)', fontWeight: 700, marginBottom: 8, letterSpacing: '.04em' }}>
            今日可以记这些 · {DIARY_FIELDS.length} 项
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {DIARY_FIELDS.map((f) => (
              <div key={f} style={{ background: 'var(--bg-card)', border: '1px solid var(--line)', borderRadius: 8, padding: '6px 9px' }}>
                <div className="mono" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink)', fontWeight: 600 }}>{f}</div>
                <div style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)', marginTop: 2, lineHeight: 1.35 }}>{DIARY_FIELD_HINTS[f]}</div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ marginTop: 4 }}>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="flex items-center gap-1"
            style={{
              border: '1px solid var(--line)', borderRadius: 10, background: 'var(--bg)',
              color: 'var(--ink-soft)', cursor: 'pointer', fontSize: 'var(--fs-sm)', fontWeight: 600, padding: '10px 14px', width: '100%',
            }}
          >
            {showGuide ? <ChevronDown size={15} /> : <ChevronDown size={15} style={{ transform: 'rotate(-90deg)' }} />}
            今日可以记这些 · {DIARY_FIELDS.length} 项
          </button>
          {showGuide && (
            <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {DIARY_FIELDS.map((f) => (
                <div key={f} style={{ background: 'var(--bg-card)', border: '1px solid var(--line)', borderRadius: 8, padding: '6px 9px' }}>
                  <div className="mono" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink)', fontWeight: 600 }}>{f}</div>
                  <div style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)', marginTop: 2, lineHeight: 1.35 }}>{DIARY_FIELD_HINTS[f]}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {error && (
        <div style={{ color: '#dc2626', fontSize: 'var(--fs-sm)', marginTop: 10 }}>{error}</div>
      )}
    </div>
  );

  // 右侧：模板结果（始终展示 11 栏目，实时填入）
  const rightColumn = (
    <div ref={resultRef} style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
        <div style={{ fontSize: 'var(--fs-base)', fontWeight: 700, color: 'var(--ink)' }}>
          整理结果
        </div>
        {generating && (
          <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--accent)', fontWeight: 600 }}>
            {(elapsedMs / 1000).toFixed(1)}s
          </span>
        )}
      </div>
      <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)', marginBottom: 12, lineHeight: 1.4 }}>
        AI 会把你的文字归类到下面的栏目，也可以直接手填或微调；没提到的栏目留空即可。
      </div>

      {/* 整理中：进度 + 实时计时，让"还在跑"肉眼可见 */}
      {generating && (
        <div style={{ background: 'var(--accent-soft)', borderRadius: 10, padding: '10px 12px', marginBottom: 12 }}>
          <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
            <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--accent)', fontWeight: 600 }}>
              AI 正在整理，别急…
            </span>
            <span className="mono" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--accent)' }}>
              {filledFields.size}/{DIARY_FIELDS.length}
            </span>
          </div>
          <div style={{ height: 4, background: 'var(--bg-card)', borderRadius: 999, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%', borderRadius: 999, background: 'var(--accent)',
                width: `${(filledFields.size / DIARY_FIELDS.length) * 100}%`,
                transition: 'width .35s ease',
              }}
            />
          </div>
          <div style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)', marginTop: 6, lineHeight: 1.4 }}>
            文字越长通常越久，一般几秒到半分钟
          </div>
        </div>
      )}

      {/* 整理完成回执：明确告诉你成功了、填了几项、花了多久、用的哪个模型 */}
      {finishInfo && !generating && (
        <div
          className="flex items-start gap-2"
          style={{ background: 'var(--accent-soft)', borderRadius: 10, padding: '10px 12px', marginBottom: 12 }}
        >
          <span style={{ color: 'var(--accent)', fontWeight: 700, fontSize: 'var(--fs-xs)', lineHeight: 1.4 }}>✓</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--accent)', fontWeight: 600, lineHeight: 1.4 }}>
              {finishInfo.local
                ? `本地整理完成 · 填入 ${finishInfo.count} 个栏目（未联网，可手填微调）`
                : `整理完成 · 填入 ${finishInfo.count} 个栏目 · 用时 ${(finishInfo.elapsedMs / 1000).toFixed(1)}s`}
            </div>
            {!finishInfo.local && (
              <div className="mono" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)', marginTop: 3, wordBreak: 'break-all' }}>
                模型 {finishInfo.modelId} · 输入 {finishInfo.promptChars} 字 → 输出 {finishInfo.answerChars} 字
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setFinishInfo(null)}
            aria-label="关闭提示"
            style={{ border: 'none', background: 'transparent', color: 'var(--ink-faint)', cursor: 'pointer', padding: 0, fontSize: 'var(--fs-xs)', lineHeight: 1 }}
          >
            ✕
          </button>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        {DIARY_FIELDS.map((field) => {
          const filled = filledFields.has(field);
          return (
            <div key={field}>
              <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
                <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-soft)', fontWeight: 600 }}>{field}</span>
                {filled && (
                  <span
                    style={{
                      fontSize: 'var(--fs-2xs)', color: 'var(--accent)', background: 'var(--accent-soft)',
                      borderRadius: 999, padding: '1px 8px', fontWeight: 600,
                    }}
                  >
                    已填
                  </span>
                )}
              </div>
              <textarea
                value={structured[field] || ''}
                onChange={(e) => updateField(field, e.target.value)}
                rows={2}
                placeholder={DIARY_FIELD_HINTS[field]}
                style={{
                  ...textareaBase,
                  borderColor: filled ? 'var(--accent)' : 'var(--line)',
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div style={overlayStyle} onClick={isDesktop ? onClose : undefined}>
      <div
        style={cardStyle}
        onClick={(e) => isDesktop && e.stopPropagation()}
      >
        {/* 顶部栏：取消 / 标题 / 保存 */}
        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: isDesktop ? '16px 20px' : '14px 16px',
            borderBottom: '1px solid var(--line)',
            background: 'var(--bg-card)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            style={{ border: 'none', background: 'transparent', color: 'var(--ink-faint)', cursor: 'pointer', padding: 6 }}
          >
            <X size={22} />
          </button>
          <div className="display font-bold" style={{ fontSize: 'var(--fs-lg)', color: 'var(--ink)' }}>
            {initial?.id ? '编辑日记' : '写日记'}
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="btn-primary"
            style={{ padding: isDesktop ? '9px 18px' : '10px 18px', fontSize: 'var(--fs-base)', minHeight: 0, opacity: saving ? 0.6 : 1 }}
          >
            {saving ? '保存中…' : '保存'}
          </button>
        </div>

        {/* 主体（可滚动） */}
        <div
          style={{
            ...sheetScroll,
            flex: 1,
            padding: isDesktop ? 20 : 16,
            paddingBottom: isDesktop ? 20 : Math.max(20, kbOffset + 16),
          }}
        >
          {isDesktop ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
              {leftColumn}
              <div style={{ borderLeft: '1px solid var(--line)', paddingLeft: 24 }}>{rightColumn}</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              {leftColumn}
              <div style={{ borderTop: '1px solid var(--line)', paddingTop: 18 }}>{rightColumn}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
