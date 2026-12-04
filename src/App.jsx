import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from './api.js';
import { clearToken, getToken, getWorkspaceId, setToken, setWorkspaceId } from './authStorage.js';

const WorkspaceContext = createContext(null);

function Protected({ children, authReady, workspacesReady, workspaceError, activeWorkspaceId }) {
  if (!authReady) return <main className="auth-page" role="status">Verificando sesión…</main>;
  if (!getToken()) return <Navigate to="/login" replace />;
  if (!workspacesReady) return <main className="auth-page" role="status">Cargando espacios de trabajo…</main>;
  if (!activeWorkspaceId) return <main className="auth-page"><p className="notice error" role="alert">{workspaceError || 'No se pudo cargar ningún espacio de trabajo.'}</p></main>;
  return children;
}

function Shell({ user, workspace, onLogout, recentChannelIds, recentSearches, onRecordSearch, children }) {
  const [channels, setChannels] = useState([]);
  const [channelsError, setChannelsError] = useState('');
  const [channelSearch, setChannelSearch] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [showRecentMenu, setShowRecentMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [notice, setNotice] = useState('');
  const globalSearchRef = useRef(null);
  const recentMenuRef = useRef(null);
  const recentButtonRef = useRef(null);
  const moreMenuRef = useRef(null);
  const moreButtonRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  const refreshChannels = useCallback(async () => {
    const result = await api('/channels', { workspaceId: workspace?._id });
    setChannels(result.channels);
    setChannelsError('');
    return result.channels;
  }, [workspace?._id]);

  useEffect(() => {
    refreshChannels().catch((error) => setChannelsError(error.message));
  }, [refreshChannels]);

  function notify(message) {
    setShowRecent(false);
    setShowRecentMenu(false);
    setNotice(message);
  }

  function toggleRecent() {
    setNotice('');
    setShowRecentMenu(false);
    setShowRecent((current) => !current);
  }

  function focusGlobalSearch() {
    globalSearchRef.current?.focus();
  }

  function applyRecentSearch(query) {
    setGlobalSearch(query);
    setChannelSearch(query);
    setShowRecentMenu(false);
    setShowRecent(false);
    setNotice('');
    focusGlobalSearch();
  }

  function handleMoreAction(action) {
    setShowMoreMenu(false);
    if (action === 'home') {
      navigate('/');
      return;
    }

    setGlobalSearch('');
    focusGlobalSearch();
    if (action === 'direct-messages') {
      notify('Los mensajes directos aún no están disponibles. Puedes buscar canales o filtrar los mensajes del canal abierto.');
    } else {
      notify('La app aún no almacena archivos compartidos. Puedes buscar referencias en los mensajes.');
    }
  }

  useEffect(() => {
    if (!showMoreMenu) return undefined;
    function closeOnOutsideClick(event) {
      if (!moreMenuRef.current?.contains(event.target)) setShowMoreMenu(false);
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setShowMoreMenu(false);
        moreButtonRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showMoreMenu]);

  useEffect(() => {
    if (!showRecentMenu) return undefined;
    function closeOnOutsideClick(event) {
      if (!recentMenuRef.current?.contains(event.target)) setShowRecentMenu(false);
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setShowRecentMenu(false);
        recentButtonRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showRecentMenu]);

  useEffect(() => {
    function handleShortcut(event) {
      if (!event.ctrlKey || !event.altKey || event.shiftKey || event.metaKey) return;
      const actions = { '1': 'home', '2': 'direct-messages', '3': 'files' };
      const action = actions[event.key];
      if (!action) return;
      event.preventDefault();
      handleMoreAction(action);
    }
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, [navigate]);

  const visibleChannels = channels.filter((channel) =>
    channel.name.toLowerCase().includes(channelSearch.toLowerCase())
  );
  const activeChannelId = location.pathname.split('/')[2];
  const recentChannels = recentChannelIds
    .map((id) => channels.find((channel) => channel._id === id))
    .filter(Boolean);

  return (
    <WorkspaceContext.Provider value={{
      channels,
      refreshChannels,
      channelsError,
      globalSearch,
      setGlobalSearch,
      workspace,
      notify,
      focusGlobalSearch
    }}>
      <div className="workspace-shell">
        <header className="appbar">
          <button className="mobile-menu" type="button" aria-label="Abrir navegación" onClick={() => setSidebarOpen(true)}>☰</button>
          <div className="history-controls">
            <button type="button" aria-label="Atrás" onClick={() => navigate(-1)}>‹</button>
            <button type="button" aria-label="Adelante" onClick={() => navigate(1)}>›</button>
            <button type="button" aria-label="Vistas recientes" onClick={toggleRecent}>◷</button>
          </div>
          <label className="global-search">
            <span aria-hidden="true">⌕</span>
            <input
              ref={globalSearchRef}
              aria-label="Buscar en Slack"
              placeholder="Buscar en Slack"
              value={globalSearch}
              onChange={(event) => setGlobalSearch(event.target.value)}
              onBlur={() => onRecordSearch(globalSearch)}
              onKeyDown={(event) => { if (event.key === 'Enter') onRecordSearch(globalSearch); }}
            />
          </label>
          <div className="appbar-actions">
            <button type="button" className="help-button" aria-label="Ayuda" onClick={() => notify('La ayuda todavía no está disponible en esta versión.')}>?</button>
            <button type="button" className="profile-button" aria-label={`Cuenta de ${user?.name || 'usuario'}`} onClick={() => notify(`Sesión iniciada como ${user?.name || 'usuario'}.`)}>
              <span className="profile-avatar">{user?.name?.slice(0, 1).toUpperCase() || 'S'}</span>
            </button>
          </div>
        </header>
        <nav className="workspace-rail" aria-label="Navegación principal">
          <Link className="rail-workspace active" to="/channels" aria-label="Slack">S</Link>
          <Link className="rail-item selected" to="/channels" aria-label="Inicio">⌂</Link>
          <div
            className="workspace-recent-wrap"
            ref={recentMenuRef}
            onMouseEnter={() => setShowRecentMenu(true)}
            onMouseLeave={() => setShowRecentMenu(false)}
          >
            <button
              className="rail-item"
              type="button"
              aria-label="Reciente"
              aria-haspopup="menu"
              aria-expanded={showRecentMenu}
              aria-controls="workspace-recent-menu"
              ref={recentButtonRef}
              onClick={() => setShowRecentMenu(true)}
            >◷</button>
            {showRecentMenu && (
              <div className="workspace-recent-popover" id="workspace-recent-menu" role="menu" aria-label="Reciente">
                <h2>Reciente</h2>
                {recentChannels.length === 0 && recentSearches.length === 0 && (
                  <p className="workspace-recent-empty">Todavía no hay canales ni búsquedas recientes.</p>
                )}
                {recentChannels.length > 0 && (
                  <section className="workspace-recent-section" aria-label="Canales recientes">
                    <h3>Canales</h3>
                    {recentChannels.map((channel) => (
                      <Link
                        key={channel._id}
                        to={`/channels/${channel._id}`}
                        role="menuitem"
                        onClick={() => {
                          setShowRecentMenu(false);
                          setShowRecent(false);
                          setGlobalSearch('');
                          setChannelSearch('');
                        }}
                      >
                        <span className="workspace-recent-icon" aria-hidden="true">#</span>
                        <span>{channel.name}</span>
                      </Link>
                    ))}
                  </section>
                )}
                {recentSearches.length > 0 && (
                  <section className="workspace-recent-section" aria-label="Búsquedas recientes">
                    <h3>Búsquedas</h3>
                    {recentSearches.map((query) => (
                      <button key={query} type="button" role="menuitem" onClick={() => applyRecentSearch(query)}>
                        <span className="workspace-recent-icon" aria-hidden="true">⌕</span>
                        <span>{query}</span>
                      </button>
                    ))}
                  </section>
                )}
              </div>
            )}
          </div>
          <div
            className="workspace-more-wrap"
            ref={moreMenuRef}
            onMouseEnter={() => setShowMoreMenu(true)}
            onMouseLeave={() => setShowMoreMenu(false)}
          >
            <button
              className="rail-item"
              type="button"
              aria-label="Más"
              aria-haspopup="menu"
              aria-expanded={showMoreMenu}
              aria-controls="workspace-more-menu"
              ref={moreButtonRef}
              onClick={() => setShowMoreMenu(true)}
            >•••</button>
            {showMoreMenu && (
              <div className="workspace-more-popover" id="workspace-more-menu" role="menu" aria-label="Más">
                <h2>Más</h2>
                <button type="button" role="menuitem" onClick={() => handleMoreAction('home')}>
                  <span className="workspace-more-icon" aria-hidden="true">⌂</span>
                  <span className="workspace-more-copy"><strong>Inicio</strong><small>Vuelve a tus espacios de trabajo</small></span>
                  <kbd>Ctrl+Alt+1</kbd>
                </button>
                <button type="button" role="menuitem" onClick={() => handleMoreAction('direct-messages')}>
                  <span className="workspace-more-icon" aria-hidden="true">✉</span>
                  <span className="workspace-more-copy"><strong>Mensajes directos</strong><small>Busca canales y mensajes</small></span>
                  <kbd>Ctrl+Alt+2</kbd>
                </button>
                <button type="button" role="menuitem" onClick={() => handleMoreAction('files')}>
                  <span className="workspace-more-icon" aria-hidden="true">▧</span>
                  <span className="workspace-more-copy"><strong>Archivos</strong><small>Busca referencias en mensajes</small></span>
                  <kbd>Ctrl+Alt+3</kbd>
                </button>
              </div>
            )}
          </div>
          <span className="rail-spacer" />
          <Link className="rail-item rail-add" to="/channels" aria-label="Crear canal">+</Link>
          <button className="rail-item" type="button" aria-label="Preferencias" onClick={() => notify('Las preferencias todavía no están disponibles en esta versión.')}>⚙</button>
        </nav>
        <aside className={`workspace-sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <header className="workspace-heading">
            <Link to="/" className="workspace-name" onClick={() => setSidebarOpen(false)}>
              <span>{workspace?.name || 'Espacio de trabajo'}</span><span className="workspace-chevron">⌄</span>
            </Link>
            <button type="button" className="sidebar-icon-button" aria-label="Preferencias del espacio" onClick={() => notify('Las preferencias del espacio todavía no están disponibles en esta versión.')}>⚙</button>
          </header>
          <section className="workspace-promo">
            <span className="promo-icon" aria-hidden="true">✦</span>
            <div><strong>Todo tu equipo, en un lugar</strong><p>Organiza conversaciones por canal.</p></div>
            <Link to="/channels" aria-label="Ver canales" onClick={() => setSidebarOpen(false)}>›</Link>
          </section>
          <label className="conversation-search">
            <span aria-hidden="true">⌕</span>
            <input
              value={channelSearch}
              onChange={(event) => setChannelSearch(event.target.value)}
              onBlur={() => onRecordSearch(channelSearch)}
              onKeyDown={(event) => { if (event.key === 'Enter') onRecordSearch(channelSearch); }}
              placeholder="Buscar una conversación..."
            />
          </label>
          <div className="sidebar-section-heading">
            <span>Canales</span>
            <Link to="/channels" aria-label="Administrar canales" onClick={() => setSidebarOpen(false)}>+</Link>
          </div>
          <nav className="channel-navigation" aria-label="Canales">
            {channelsError && <p className="sidebar-error" role="alert">{channelsError}</p>}
            {visibleChannels.map((channel) => (
              <Link
                key={channel._id}
                to={`/channels/${channel._id}`}
                className={`sidebar-channel${activeChannelId === channel._id ? ' active' : ''}`}
                onClick={() => { setSidebarOpen(false); setGlobalSearch(''); }}
              >
                <span className="sidebar-channel-hash">#</span>{channel.name}
              </Link>
            ))}
            {!channelsError && visibleChannels.length === 0 && (
              <p className="sidebar-empty">{channelSearch ? 'No se encontraron canales.' : 'Todavía no hay canales.'}</p>
            )}
            <Link className="add-channel-link" to="/channels" onClick={() => setSidebarOpen(false)}>
              <span>＋</span>Añadir canales
            </Link>
          </nav>
          <footer className="sidebar-footer">
            <span className="sidebar-user-avatar">{user?.name?.slice(0, 1).toUpperCase() || 'S'}</span>
            <span className="sidebar-user-name">{user?.name || 'Mi cuenta'}</span>
            <button type="button" className="sidebar-logout" onClick={onLogout}>Salir</button>
          </footer>
        </aside>
        {sidebarOpen && <button className="sidebar-backdrop" type="button" aria-label="Cerrar navegación" onClick={() => setSidebarOpen(false)} />}
        <div className="workspace-main">
          {showRecent && (
            <div className="notice success" role="status">
              <strong>Vistas recientes</strong>
              {recentChannels.length > 0 ? (
                <nav aria-label="Canales recientes">
                  {recentChannels.map((channel) => (
                    <Link
                      className="sidebar-channel"
                      key={channel._id}
                      to={`/channels/${channel._id}`}
                      onClick={() => setShowRecent(false)}
                    >
                      <span className="sidebar-channel-hash">#</span>{channel.name}
                    </Link>
                  ))}
                </nav>
              ) : <p>Aún no visitaste ningún canal.</p>}
            </div>
          )}
          {notice && <div className="notice success" role="status">{notice} <button type="button" aria-label="Cerrar aviso" onClick={() => setNotice('')}>×</button></div>}
          {children}
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
}

function AuthPage({ mode, onAuthenticated }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const register = mode === 'register';

  async function submit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (register) {
        const result = await api('/auth/register', { method: 'POST', body: JSON.stringify(form) });
        setNotice(result.message);
      } else {
        const result = await api('/auth/login', { method: 'POST', body: JSON.stringify(form) });
        setToken(result.token);
        onAuthenticated(result.user);
        navigate('/');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand auth-brand" to="/login"><span className="brand-mark">S</span> Slack</Link>
        <p className="eyebrow">{register ? 'EMPIEZA A COLABORAR' : 'QUÉ BUENO VERTE'}</p>
        <h1>{register ? 'Crea tu cuenta' : 'Inicia sesión'}</h1>
        <p className="muted">{register ? 'Un espacio para que tu equipo avance junto.' : 'Continúa la conversación con tu equipo.'}</p>
        {error && <div className="notice error" role="alert">{error}</div>}
        {notice && <div className="notice success" role="status">{notice}</div>}
        <form onSubmit={submit} className="form-stack">
          {register && <label>Nombre<input autoComplete="name" required minLength="2" maxLength="80" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>}
          <label>Correo electrónico<input type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>Contraseña<input type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : undefined} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
          <button className="button button-primary full" disabled={busy}>{busy ? 'Un momento…' : register ? 'Crear cuenta' : 'Iniciar sesión'}</button>
        </form>
        <p className="auth-switch">{register ? '¿Ya tienes cuenta?' : '¿Primera vez aquí?'} <Link to={register ? '/login' : '/register'}>{register ? 'Inicia sesión' : 'Regístrate'}</Link></p>
      </section>
    </main>
  );
}

function VerifyPage() {
  const [message, setMessage] = useState('Verificando tu correo…');
  const [failed, setFailed] = useState(false);
  const [verified, setVerified] = useState(false);
  const started = useRef(false);
  const navigate = useNavigate();
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      setFailed(true);
      setMessage('El enlace de verificación no es válido.');
      return;
    }
    api(`/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then((result) => {
        setMessage(result.message);
        setVerified(true);
      })
      .catch((error) => { setFailed(true); setMessage(error.message); });
  }, []);
  useEffect(() => {
    if (!verified) return undefined;
    const redirectTimer = window.setTimeout(() => navigate('/login', { replace: true }), 1800);
    return () => window.clearTimeout(redirectTimer);
  }, [verified, navigate]);
  return <main className="auth-page"><section className="auth-card"><Link className="brand auth-brand" to="/login"><span className="brand-mark">S</span> Slack</Link><h1>{failed ? 'No se pudo verificar' : 'Verificación de correo'}</h1><p className={failed ? 'notice error' : 'notice success'}>{message}</p><Link className="button button-primary full" to="/login">Ir a iniciar sesión</Link></section></main>;
}

function ChannelsPage({ user }) {
  const { channels, refreshChannels, channelsError, globalSearch, setGlobalSearch, workspace } = useContext(WorkspaceContext);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [busy, setBusy] = useState(false);
  const searchTerm = globalSearch.trim().toLowerCase();
  const visibleChannels = channels.filter((channel) =>
    `${channel.name} ${channel.description || ''}`.toLowerCase().includes(searchTerm)
  );

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(editing ? `/channels/${editing._id}` : '/channels', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(form),
        workspaceId: workspace?._id
      });
      setEditing(null);
      setForm({ name: '', description: '' });
      await refreshChannels();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  function startEdit(channel) {
    setEditing(channel);
    setForm({ name: channel.name, description: channel.description || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function remove(channel) {
    if (!window.confirm(`¿Eliminar #${channel.name} y todos sus mensajes?`)) return;
    try {
      await api(`/channels/${channel._id}`, { method: 'DELETE', workspaceId: workspace?._id });
      await refreshChannels();
    } catch (e) { setError(e.message); }
  }

  return (
    <main className="workspace-view channels-view">
      <section className="workspace-page-heading">
        <div><p className="eyebrow">ESPACIO DE TRABAJO</p><h1>Canales</h1><p className="muted">Organiza las conversaciones de tu equipo por tema o proyecto.</p></div>
        <span className="member-count">{channels.length} canales</span>
      </section>
      {(error || channelsError) && <div className="notice error" role="alert">{error || channelsError}</div>}
      <section className="panel create-panel">
        <h2>{editing ? 'Editar canal' : 'Crear un canal'}</h2>
        <form className="channel-form" onSubmit={save}>
          <label>Nombre del canal<input required minLength="2" maxLength="60" placeholder="por ejemplo, producto" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Descripción <span className="muted">(opcional)</span><input maxLength="280" placeholder="¿De qué se conversa aquí?" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <div className="form-actions"><button className="button button-primary" disabled={busy}>{busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear canal'}</button>{editing && <button type="button" className="button button-quiet" onClick={() => { setEditing(null); setForm({ name: '', description: '' }); }}>Cancelar</button>}</div>
        </form>
      </section>
      <section className="channel-section"><div className="section-title"><h2>Todos los canales</h2><span className="count">{channels.length}</span></div>
        {channels.length === 0 ? <div className="empty-state"><div className="empty-icon">#</div><h3>Aún no hay canales</h3><p>Crea el primero para comenzar a conversar.</p></div> :
          visibleChannels.length === 0 ? <p className="muted">No hay canales que coincidan con “{globalSearch}”.</p> :
            <div className="channel-list">{visibleChannels.map((channel) => <article className="channel-card" key={channel._id}>
              <Link to={`/channels/${channel._id}`} className="channel-main" onClick={() => setGlobalSearch('')}><span className="channel-hash">#</span><span><strong>{channel.name}</strong><small>{channel.description || 'Sin descripción'} · creado por {channel.createdBy?.name || 'un miembro'}</small></span></Link>
              <div className="channel-tools"><Link className="button button-quiet" to={`/channels/${channel._id}`} onClick={() => setGlobalSearch('')}>Abrir</Link>{String(channel.createdBy?._id) === String(user?.id) && <><button className="icon-button" aria-label={`Editar ${channel.name}`} onClick={() => startEdit(channel)}>Editar</button><button className="icon-button danger-text" aria-label={`Eliminar ${channel.name}`} onClick={() => remove(channel)}>Eliminar</button></>}</div>
            </article>)}</div>}
      </section>
    </main>
  );
}

function ChannelPage({ user }) {
  const { channelId } = useParams();
  const navigate = useNavigate();
  const { globalSearch, setGlobalSearch, notify, focusGlobalSearch, workspace } = useContext(WorkspaceContext);
  const [channel, setChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [content, setContent] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editingText, setEditingText] = useState('');
  const [error, setError] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const searchTerm = globalSearch.trim().toLowerCase();
  const visibleMessages = messages.filter((message) =>
    `${message.content} ${message.author?.name || ''}`.toLowerCase().includes(searchTerm)
  );

  async function load() {
    try {
      const [channelResult, messageResult] = await Promise.all([
        api(`/channels/${channelId}`, { workspaceId: workspace?._id }),
        api(`/channels/${channelId}/messages`, { workspaceId: workspace?._id })
      ]);
      setChannel(channelResult.channel);
      setMessages(messageResult.messages);
      setError('');
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { setIsFavorite(false); load(); }, [channelId, workspace?._id]);

  async function send(event) {
    event.preventDefault();
    if (!content.trim()) return;
    try {
      await api(`/channels/${channelId}/messages`, { method: 'POST', body: JSON.stringify({ content }), workspaceId: workspace?._id });
      setContent('');
      await load();
    } catch (e) { setError(e.message); }
  }
  async function saveMessage(id) {
    try {
      await api(`/messages/${id}`, { method: 'PUT', body: JSON.stringify({ content: editingText }), workspaceId: workspace?._id });
      setEditingId('');
      await load();
    } catch (e) { setError(e.message); }
  }
  async function deleteMessage(message) {
    if (!window.confirm('¿Eliminar este mensaje?')) return;
    try {
      await api(`/messages/${message._id}`, { method: 'DELETE', workspaceId: workspace?._id });
      await load();
    } catch (e) { setError(e.message); }
  }

  return <main className="workspace-view channel-view">
    {error && <div className="notice error channel-error" role="alert">{error}</div>}
    {channel && <>
      <header className="channel-toolbar">
        <button type="button" className="channel-star" aria-label={isFavorite ? 'Quitar canal de favoritos' : 'Marcar canal como favorito'} aria-pressed={isFavorite} onClick={() => { setIsFavorite((current) => !current); notify(isFavorite ? 'Canal quitado de favoritos en esta sesión.' : 'Canal marcado como favorito en esta sesión.'); }}>{isFavorite ? '★' : '☆'}</button>
        <div className="channel-title-block">
          <h1><span>#</span>{channel.name}</h1>
          <p>{channel.description || 'Conversación del equipo'}</p>
        </div>
        <div className="channel-toolbar-actions">
          <button type="button" className="invite-button" onClick={() => notify('Las invitaciones no están disponibles en esta versión.')}><span aria-hidden="true">♙</span>Invitar compañeros</button>
          <button type="button" className="header-action" aria-label="Juntas" onClick={() => notify('Las juntas no están disponibles en esta versión.')}><span aria-hidden="true">♬</span><span className="desktop-action-label">Junta</span>⌄</button>
          <button type="button" className="header-action notification-button" aria-label="Notificaciones" onClick={() => notify('Las notificaciones de canales no están configuradas.')}>♧</button>
          <button type="button" className="header-action" aria-label="Buscar en el canal" onClick={focusGlobalSearch}>⌕</button>
          <button type="button" className="header-action" aria-label="Más opciones" onClick={() => notify('No hay más opciones configuradas para este canal.')}>⋮</button>
        </div>
      </header>
      <nav className="channel-tabs" aria-label="Secciones del canal">
        <button type="button" className="channel-tab active"><span aria-hidden="true">●</span>Mensajes</button>
        <button type="button" className="channel-tab" disabled><span aria-hidden="true">▧</span>Añadir canvas</button>
        <button type="button" className="channel-tab tab-add" aria-label="Añadir una pestaña" disabled>+</button>
      </nav>
      <section className="conversation-panel">
        <div className="message-list" aria-live="polite">
          <div className="message-day-divider"><span>Hoy⌄</span></div>
          {messages.length === 0 && !searchTerm && <div className="empty-state compact"><div className="empty-icon">✦</div><h3>Inicia la conversación</h3><p>Escribe el primer mensaje en #{channel.name}.</p></div>}
          {visibleMessages.length === 0 && searchTerm && <p className="muted">No hay mensajes que coincidan con “{globalSearch}”.</p>}
          {visibleMessages.map((message) => <article className="message" key={message._id}>
            <div className="message-avatar">{message.author?.name?.slice(0, 1).toUpperCase()}</div>
            <div className="message-body"><div className="message-meta"><strong>{message.author?.name || 'Miembro'}</strong><time>{new Date(message.createdAt).toLocaleString()}</time></div>
              {editingId === message._id ? <div className="edit-message"><textarea value={editingText} maxLength="4000" onChange={(e) => setEditingText(e.target.value)} /><button type="button" className="button button-primary small" onClick={() => saveMessage(message._id)}>Guardar</button><button type="button" className="button button-quiet small" onClick={() => setEditingId('')}>Cancelar</button></div> : <p>{message.content}</p>}
            </div>
            {String(message.author?._id) === String(user?.id) && editingId !== message._id && <div className="message-actions"><button type="button" className="icon-button" onClick={() => { setEditingId(message._id); setEditingText(message.content); }}>Editar</button><button type="button" className="icon-button danger-text" onClick={() => deleteMessage(message)}>Eliminar</button></div>}
          </article>)}
        </div>
        <form className="message-composer" onSubmit={send}>
          <div className="composer-formatting" aria-label="Formato del mensaje">
            <button type="button" disabled aria-label="Negrita"><strong>B</strong></button>
            <button type="button" disabled aria-label="Cursiva"><em>I</em></button>
            <button type="button" disabled aria-label="Subrayado"><u>U</u></button>
            <span className="formatting-divider" />
            <button type="button" disabled aria-label="Enlace">↗</button>
            <button type="button" disabled aria-label="Lista">☷</button>
            <button type="button" disabled aria-label="Código">&lt;/&gt;</button>
          </div>
          <textarea placeholder={`Enviar un mensaje a #${channel.name}`} aria-label={`Mensaje a ${channel.name}`} value={content} maxLength="4000" onChange={(e) => setContent(e.target.value)} />
          <div className="composer-footer">
            <div className="composer-shortcuts"><button type="button" disabled aria-label="Añadir contenido">＋</button><button type="button" disabled aria-label="Mencionar">@</button><span className="muted">{content.length}/4000</span></div>
            <button className="send-button" disabled={!content.trim()} aria-label="Enviar mensaje">➤</button>
          </div>
        </form>
      </section>
    </>}
  </main>;
}

function WorkspaceHome({
  user,
  workspaces,
  activeWorkspaceId,
  workspacesReady,
  workspaceError,
  onOpenWorkspace,
  onCreateWorkspace
}) {
  const [notice, setNotice] = useState('');
  const [creating, setCreating] = useState(false);
  const [workspaceName, setWorkspaceName] = useState('');
  const [createError, setCreateError] = useState('');
  const [busy, setBusy] = useState(false);
  const activeWorkspace = workspaces.find((workspace) => workspace._id === activeWorkspaceId);

  async function submitWorkspace(event) {
    event.preventDefault();
    setCreateError('');
    setBusy(true);
    try {
      await onCreateWorkspace(workspaceName.trim());
      setWorkspaceName('');
      setCreating(false);
    } catch (error) {
      setCreateError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="workspace-home">
      <header className="workspace-home-hero">
        <nav className="workspace-home-nav" aria-label="Navegación principal">
          <Link className="workspace-home-brand" to="/" aria-label="Slack, inicio">
            <span className="workspace-home-brand-mark" aria-hidden="true">✣</span>
            <span>slack</span>
          </Link>
          <div className="workspace-home-nav-links">
            <a href="#mis-espacios">Espacios</a>
            <a href="#como-empezar">Cómo empezar</a>
          </div>
          <div className="workspace-home-nav-actions">
            <button type="button" className="workspace-home-sales" onClick={() => setNotice('La atención comercial no está disponible en esta versión.')}>Hablar con ventas</button>
            <button type="button" className="workspace-home-create" onClick={() => setCreating(true)}>Crear un nuevo espacio de trabajo</button>
          </div>
        </nav>
        {notice && <p className="workspace-home-notice" role="status">{notice}</p>}
        <div className="workspace-home-welcome">
          <h1>¡Hola de nuevo!</h1>
          <p>Elige un espacio de trabajo para comenzar.</p>
          {user?.name && <span>Te damos la bienvenida, {user.name}.</span>}
        </div>
      </header>

      <section className="workspace-home-content" id="mis-espacios">
        <div className="workspace-home-grid">
          <div className="workspace-home-list-column">
            <h2 className="workspace-home-section-title"><span aria-hidden="true">▦</span> Mis espacios de trabajo</h2>
            <section className="workspace-home-list-card" aria-label="Mis espacios de trabajo">
              <div className="workspace-home-tab">Espacios de trabajo</div>
              <div className="workspace-home-list-body">
                <h3>{workspaces.length ? 'Tus espacios' : 'Todavía no tienes espacios'}</h3>
                {workspaceError && <p className="workspace-home-error" role="alert">{workspaceError}</p>}
                {!workspacesReady && <p className="workspace-home-empty">Cargando tus espacios…</p>}
                {workspaces.map((workspace) => (
                  <button
                    type="button"
                    className={`workspace-home-item${workspace._id === activeWorkspaceId ? ' is-active' : ''}`}
                    key={workspace._id}
                    onClick={() => onOpenWorkspace(workspace._id)}
                  >
                    <span className="workspace-home-item-mark" aria-hidden="true">{workspace.name.slice(0, 1).toUpperCase()}</span>
                    <span className="workspace-home-item-copy">
                      <strong>{workspace.name}</strong>
                      <small>{workspace.isDefault ? 'Canales y conversaciones existentes' : 'Espacio privado'}</small>
                    </span>
                    <span className="workspace-home-item-arrow" aria-hidden="true">→</span>
                  </button>
                ))}
                <button type="button" className="workspace-home-add" onClick={() => setCreating((current) => !current)}>
                  <span aria-hidden="true">＋</span>Agregar otro espacio de trabajo
                </button>
              </div>
            </section>
          </div>

          <aside className="workspace-home-side-column" id="como-empezar">
            <h2 className="workspace-home-section-title"><span className="workspace-home-side-icon" aria-hidden="true">✦</span> {activeWorkspace?.name || 'Tu espacio de trabajo'}</h2>
            <article className="workspace-home-side-card">
              <h3>Organiza cada equipo en su propio lugar.</h3>
              <p>Los nuevos espacios empiezan vacíos y solo son visibles para quien los crea.</p>
              <button type="button" onClick={() => activeWorkspace && onOpenWorkspace(activeWorkspace._id)}>Abrir espacio de trabajo</button>
            </article>
            <article className="workspace-home-side-card workspace-home-side-card-secondary">
              <h3>¿Por dónde empezar?</h3>
              <p>Explora los canales disponibles o crea uno para comenzar una conversación.</p>
              <button type="button" onClick={() => activeWorkspace && onOpenWorkspace(activeWorkspace._id)}>Explorar canales</button>
            </article>
          </aside>
        </div>
      </section>
      {creating && (
        <div className="workspace-create-overlay">
          <section className="workspace-create-dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-create-title">
            <button
              type="button"
              className="workspace-create-close"
              aria-label="Cerrar"
              onClick={() => { setCreating(false); setCreateError(''); }}
            >×</button>
            <h2 id="workspace-create-title">Crear un espacio de trabajo</h2>
            <p>Asigna un nombre para identificarlo en tu lista de espacios.</p>
            <form className="workspace-home-create-form" onSubmit={submitWorkspace}>
              <label htmlFor="new-workspace-name">Nombre del espacio</label>
              <input
                id="new-workspace-name"
                autoFocus
                required
                minLength="2"
                maxLength="80"
                value={workspaceName}
                onChange={(event) => setWorkspaceName(event.target.value)}
              />
              {createError && <p className="workspace-home-error" role="alert">{createError}</p>}
              <div className="workspace-home-form-actions">
                <button type="button" className="workspace-home-cancel" onClick={() => { setCreating(false); setCreateError(''); }}>Cancelar</button>
                <button type="submit" className="workspace-home-submit" disabled={busy}>{busy ? 'Creando…' : 'Crear espacio'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaces, setWorkspaces] = useState([]);
  const [workspacesReady, setWorkspacesReady] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('');
  const [recentChannelIds, setRecentChannelIds] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const channelId = location.pathname.match(/^\/channels\/([^/]+)/)?.[1];
    if (!channelId) return;
    setRecentChannelIds((current) => [channelId, ...current.filter((id) => id !== channelId)].slice(0, 5));
  }, [location.pathname]);

  useEffect(() => {
    if (!getToken()) {
      setAuthReady(true);
      return;
    }
    api('/auth/me')
      .then((result) => setUser(result.user))
      .catch(() => {
        clearToken();
        setUser(null);
      })
      .finally(() => setAuthReady(true));
  }, []);

  useEffect(() => {
    if (!user?.id) {
      setWorkspaces([]);
      setActiveWorkspaceId('');
      setWorkspaceError('');
      setWorkspacesReady(false);
      return undefined;
    }

    let cancelled = false;
    setWorkspacesReady(false);
    setWorkspaceError('');
    api('/workspaces')
      .then((result) => {
        if (cancelled) return;
        const availableWorkspaces = result.workspaces;
        const selectedWorkspace = availableWorkspaces.find((workspace) => workspace._id === getWorkspaceId())
          || availableWorkspaces.find((workspace) => workspace.isDefault)
          || availableWorkspaces[0];
        setWorkspaces(availableWorkspaces);
        setActiveWorkspaceId(selectedWorkspace?._id || '');
        setWorkspaceId(selectedWorkspace?._id || '');
      })
      .catch((error) => {
        if (cancelled) return;
        setWorkspaceError(error.message);
        setWorkspaceId('');
      })
      .finally(() => {
        if (!cancelled) setWorkspacesReady(true);
      });

    return () => { cancelled = true; };
  }, [user?.id]);

  const activeWorkspace = workspaces.find((workspace) => workspace._id === activeWorkspaceId);

  function openWorkspace(workspaceId) {
    if (!workspaces.some((workspace) => workspace._id === workspaceId)) return;
    setActiveWorkspaceId(workspaceId);
    setWorkspaceId(workspaceId);
    navigate('/channels');
  }

  async function createWorkspace(name) {
    const result = await api('/workspaces', {
      method: 'POST',
      body: JSON.stringify({ name })
    });
    const createdWorkspace = result.workspace;
    setWorkspaces((current) => [...current, createdWorkspace]);
    setActiveWorkspaceId(createdWorkspace._id);
    setWorkspaceId(createdWorkspace._id);
    navigate('/channels');
  }

  function rememberSearch(query) {
    const search = query.trim();
    if (search.length < 2) return;
    setRecentSearches((current) => [
      search,
      ...current.filter((item) => item.toLowerCase() !== search.toLowerCase())
    ].slice(0, 5));
  }

  function logout() {
    clearToken();
    setUser(null);
    setWorkspaces([]);
    setActiveWorkspaceId('');
    navigate('/login');
  }

  const protectedProps = {
    authReady,
    workspacesReady,
    workspaceError,
    activeWorkspaceId
  };

  return <Routes>
    <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage mode="login" onAuthenticated={setUser} />} />
    <Route path="/register" element={user ? <Navigate to="/" replace /> : <AuthPage mode="register" onAuthenticated={setUser} />} />
    <Route path="/verify-email" element={<VerifyPage />} />
    <Route path="/" element={<Protected {...protectedProps}><WorkspaceHome user={user} workspaces={workspaces} activeWorkspaceId={activeWorkspaceId} workspacesReady={workspacesReady} workspaceError={workspaceError} onOpenWorkspace={openWorkspace} onCreateWorkspace={createWorkspace} /></Protected>} />
    <Route path="/channels" element={<Protected {...protectedProps}><Shell user={user} workspace={activeWorkspace} onLogout={logout} recentChannelIds={recentChannelIds} recentSearches={recentSearches} onRecordSearch={rememberSearch}><ChannelsPage user={user} /></Shell></Protected>} />
    <Route path="/channels/:channelId" element={<Protected {...protectedProps}><Shell user={user} workspace={activeWorkspace} onLogout={logout} recentChannelIds={recentChannelIds} recentSearches={recentSearches} onRecordSearch={rememberSearch}><ChannelPage user={user} /></Shell></Protected>} />
    <Route path="*" element={<Navigate to={getToken() ? '/' : '/login'} replace />} />
  </Routes>;
}
