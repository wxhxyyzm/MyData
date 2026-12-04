import { useEffect, useState } from 'react';
import { Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import AppShell from '../../components/AppShell';
import ErrorScreen from '../../components/ErrorScreen';
import LoadingScreen from '../../components/LoadingScreen';
import { ClipboardList, Lightbulb } from '../../icons';
import { useAuth } from '../../hooks/useAuth';
import { useIsDesktop } from '../../hooks/useMediaQuery';
import { insertList, loadLists, loadNotes } from './api';
import { DEFAULT_LISTS } from './presets';
import ListView from './views/ListView';
import ListsView from './views/ListsView';
import NotesView from './views/NotesView';

const TABS = [
  { id: 'lists', label: '清单', Icon: ClipboardList },
  { id: 'notes', label: '灵感', Icon: Lightbulb },
];

export default function FoyerPage() {
  const { isOwner } = useAuth();
  const isDesktop = useIsDesktop();
  const [notes, setNotes] = useState([]);
  const [lists, setLists] = useState([]);
  const [archivedLists, setArchivedLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([loadNotes(), loadLists({ includeArchived: true })])
      .then(async ([notesData, listsData]) => {
        setNotes(notesData);
        setLists((listsData || []).filter((l) => !l.archived));
        setArchivedLists((listsData || []).filter((l) => l.archived));

        // 首次使用时补默认清单。
        // 显式传排序号：Promise.all 并发插入时，各自去算「末尾」会撞成同一个值，
        // 顺序就退化成按创建时间，而这两条往往落在同一毫秒里，顺序不稳定。
        if ((listsData || []).length === 0 && isOwner) {
          const defaults = await Promise.all(
            DEFAULT_LISTS.map((l, index) => insertList({ ...l, sort_order: index })),
          );
          setLists(defaults);
        }
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [isOwner]);

  if (loading) return <LoadingScreen type="list" isDesktop={isDesktop} />;
  if (error) return <ErrorScreen title="玄关加载失败" message={error.message} />;

  // 主题色、响应式外框统一由各视图内的 AppShell 负责，这里不再包一层 data-room
  return (
    <Routes>
      <Route
        index
        element={(
          <MainView
            notes={notes}
            setNotes={setNotes}
            lists={lists}
            setLists={setLists}
            archivedLists={archivedLists}
            setArchivedLists={setArchivedLists}
          />
        )}
      />
      <Route
        path="list/:listId"
        element={<ListDetailView lists={[...lists, ...archivedLists]} />}
      />
    </Routes>
  );
}

function MainView({ notes, setNotes, lists, setLists, archivedLists, setArchivedLists }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'lists';

  return (
    <AppShell
      room="foyer"
      title="玄关"
      emoji="🚪"
      tabs={TABS}
      active={tab}
      onChange={(id) => setSearchParams({ tab: id }, { replace: true })}
    >
      {tab === 'notes'
        ? <NotesView notes={notes} setNotes={setNotes} />
        : (
          <ListsView
            lists={lists}
            setLists={setLists}
            archivedLists={archivedLists}
            setArchivedLists={setArchivedLists}
          />
        )}
    </AppShell>
  );
}

function ListDetailView({ lists }) {
  const { listId } = useParams();
  const navigate = useNavigate();
  const list = lists.find((l) => String(l.id) === String(listId));

  return (
    <AppShell
      room="foyer"
      title={list?.title || '清单'}
      emoji={list?.emoji || '📋'}
      onBack={() => navigate('/foyer')}
    >
      <ListView lists={lists} />
    </AppShell>
  );
}
