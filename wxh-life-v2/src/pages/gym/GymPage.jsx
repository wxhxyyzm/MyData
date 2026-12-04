import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AppShell from '../../components/AppShell';
import ErrorScreen from '../../components/ErrorScreen';
import LoadingScreen from '../../components/LoadingScreen';
import { useAuth } from '../../hooks/useAuth';
import { useIsDesktop } from '../../hooks/useMediaQuery';
import { useToast } from '../../hooks/useToast';
import { Calendar, Plus, Settings, TrendingUp } from '../../icons';
import {
  deleteEntryById,
  insertEntry,
  loadCustom,
  loadEntries,
  saveCustom as saveCustomApi,
  updateEntry as updateEntryApi,
} from './api';
import LogView from './views/LogView';
import SettingsView from './views/SettingsView';
import StatsView from './views/StatsView';
import TodayView from './views/TodayView';

const TABS = [
  { id: 'today', label: '记录', Icon: Plus },
  { id: 'log', label: '日志', Icon: Calendar },
  { id: 'stats', label: '统计', Icon: TrendingUp },
  { id: 'settings', label: '设置', Icon: Settings },
];

export default function GymPage() {
  const { isOwner } = useAuth();
  const isDesktop = useIsDesktop();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'today';

  const [entries, setEntries] = useState([]);
  const [custom, setCustom] = useState({ cardio: [], strength: [], locations: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    Promise.all([loadEntries(), loadCustom()])
      .then(([entryData, customData]) => {
        setEntries(entryData);
        setCustom(customData);
      })
      .catch(setLoadError)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingScreen type="detail" isDesktop={isDesktop} />;
  if (loadError) return <ErrorScreen title="健身房加载失败" message={loadError.message} />;

  const requireOwner = () => {
    if (isOwner) return true;
    showToast('只读模式，请先登录');
    return false;
  };

  const addEntry = async (entry) => {
    if (!requireOwner()) return;
    const tempId = `tmp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    setEntries((current) => [{ ...entry, id: tempId }, ...current]);
    try {
      const realId = await insertEntry(entry);
      setEntries((current) => current.map((item) => (item.id === tempId ? { ...item, id: realId } : item)));
      showToast('已保存训练记录');
    } catch (error) {
      setEntries((current) => current.filter((item) => item.id !== tempId));
      showToast(error.message);
    }
  };

  const updateEntry = async (entry) => {
    if (!requireOwner()) return;
    const previous = entries;
    setEntries((current) => current.map((item) => (item.id === entry.id ? entry : item)));
    try {
      await updateEntryApi(entry);
      showToast('已更新');
    } catch (error) {
      setEntries(previous);
      showToast(error.message);
    }
  };

  const deleteEntry = async (id) => {
    if (!requireOwner()) return;
    const previous = entries;
    setEntries((current) => current.filter((entry) => entry.id !== id));
    try {
      await deleteEntryById(id);
      showToast('已删除');
    } catch (error) {
      setEntries(previous);
      showToast(error.message);
    }
  };

  const saveCustomPresets = async (nextCustom) => {
    if (!requireOwner()) return;
    setCustom(nextCustom);
    try {
      const id = await saveCustomApi(nextCustom);
      if (nextCustom.id !== id) setCustom((prev) => ({ ...prev, id }));
    } catch (error) {
      showToast(error.message);
    }
  };

  const addCustomPreset = async (type, preset) => {
    const nextCustom = { ...custom, [type]: [...(custom[type] || []), preset] };
    await saveCustomPresets(nextCustom);
  };

  return (
    <AppShell
      room="gym"
      title="健身房"
      emoji="🏋️"
      tabs={TABS}
      active={tab}
      onChange={(id) => setSearchParams({ tab: id }, { replace: true })}
    >
      {tab === 'today' && (
        <TodayView entries={entries} custom={custom} onAdd={addEntry} onAddCustomPreset={addCustomPreset} />
      )}
      {tab === 'log' && (
        <LogView entries={entries} custom={custom} onDelete={deleteEntry} onUpdate={updateEntry} />
      )}
      {tab === 'stats' && <StatsView entries={entries} />}
      {tab === 'settings' && (
        <SettingsView entries={entries} custom={custom} onSaveCustom={saveCustomPresets} />
      )}
    </AppShell>
  );
}
