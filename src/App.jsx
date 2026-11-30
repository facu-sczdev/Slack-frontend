import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { api } from './api.js';
import { clearToken, getToken, setToken } from './authStorage.js';

function Protected({ children, authReady }) {
  if (!authReady) return <main className="auth-page" role="status">Verificando sesión…</main>;
  return getToken() ? children : <Navigate to="/login" replace />;
}

function Shell({ user, onLogout, children }) {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/channels"><span className="brand-mark">S</span> Slack</Link>
        <div className="account">
          <span>{user?.name}</span>
          <button className="button button-quiet" onClick={onLogout}>Cerrar sesión</button>
        </div>
      </header>
      {children}
    </div>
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
        navigate('/channels');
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
  const started = useRef(false);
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
      .then((result) => setMessage(result.message))
      .catch((error) => { setFailed(true); setMessage(error.message); });
  }, []);
  return <main className="auth-page"><section className="auth-card"><Link className="brand auth-brand" to="/login"><span className="brand-mark">S</span> Slack</Link><h1>{failed ? 'No se pudo verificar' : 'Verificación de correo'}</h1><p className={failed ? 'notice error' : 'notice success'}>{message}</p><Link className="button button-primary full" to="/login">Ir a iniciar sesión</Link></section></main>;
}

function ChannelsPage({ user }) {
  const [channels, setChannels] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const result = await api('/channels');
      setChannels(result.channels);
      setError('');
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(editing ? `/channels/${editing._id}` : '/channels', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(form)
      });
      setEditing(null);
      setForm({ name: '', description: '' });
      await load();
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
      await api(`/channels/${channel._id}`, { method: 'DELETE' });
      await load();
    } catch (e) { setError(e.message); }
  }

  return (
    <main className="content">
      <section className="page-heading"><div><p className="eyebrow">TU ESPACIO DE TRABAJO</p><h1>Canales</h1><p className="muted">Organiza las conversaciones por tema, proyecto o equipo.</p></div><div className="avatar">{user?.name?.slice(0, 1).toUpperCase()}</div></section>
      {error && <div className="notice error" role="alert">{error}</div>}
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
          <div className="channel-list">{channels.map((channel) => <article className="channel-card" key={channel._id}>
            <Link to={`/channels/${channel._id}`} className="channel-main"><span className="channel-hash">#</span><span><strong>{channel.name}</strong><small>{channel.description || 'Sin descripción'} · creado por {channel.createdBy?.name || 'un miembro'}</small></span></Link>
            <div className="channel-tools"><Link className="button button-quiet" to={`/channels/${channel._id}`}>Abrir</Link>{String(channel.createdBy?._id) === String(user?.id) && <><button className="icon-button" aria-label={`Editar ${channel.name}`} onClick={() => startEdit(channel)}>Editar</button><button className="icon-button danger-text" aria-label={`Eliminar ${channel.name}`} onClick={() => remove(channel)}>Eliminar</button></>}</div>
          </article>)}</div>}
      </section>
    </main>
  );
}

function ChannelPage({ user }) {
  const { channelId } = useParams();
  const navigate = useNavigate();
  const [channel, setChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [content, setContent] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editingText, setEditingText] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      const [channelResult, messageResult] = await Promise.all([
        api(`/channels/${channelId}`),
        api(`/channels/${channelId}/messages`)
      ]);
      setChannel(channelResult.channel);
      setMessages(messageResult.messages);
      setError('');
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, [channelId]);

  async function send(event) {
    event.preventDefault();
    if (!content.trim()) return;
    try {
      await api(`/channels/${channelId}/messages`, { method: 'POST', body: JSON.stringify({ content }) });
      setContent('');
      await load();
    } catch (e) { setError(e.message); }
  }
  async function saveMessage(id) {
    try {
      await api(`/messages/${id}`, { method: 'PUT', body: JSON.stringify({ content: editingText }) });
      setEditingId('');
      await load();
    } catch (e) { setError(e.message); }
  }
  async function deleteMessage(message) {
    if (!window.confirm('¿Eliminar este mensaje?')) return;
    try {
      await api(`/messages/${message._id}`, { method: 'DELETE' });
      await load();
    } catch (e) { setError(e.message); }
  }

  return <main className="content channel-page">
    <Link to="/channels" className="back-link">← Todos los canales</Link>
    {error && <div className="notice error" role="alert">{error}</div>}
    {channel && <>
      <section className="channel-heading"><div className="channel-heading-icon">#</div><div><p className="eyebrow">CANAL</p><h1>{channel.name}</h1><p className="muted">{channel.description || 'Conversación del equipo'}</p></div></section>
      <section className="messages-panel">
        <div className="message-list" aria-live="polite">
          {messages.length === 0 && <div className="empty-state compact"><div className="empty-icon">✦</div><h3>Inicia la conversación</h3><p>Escribe el primer mensaje en #{channel.name}.</p></div>}
          {messages.map((message) => <article className="message" key={message._id}>
            <div className="message-avatar">{message.author?.name?.slice(0, 1).toUpperCase()}</div>
            <div className="message-body"><div className="message-meta"><strong>{message.author?.name || 'Miembro'}</strong><time>{new Date(message.createdAt).toLocaleString()}</time></div>
              {editingId === message._id ? <div className="edit-message"><textarea value={editingText} maxLength="4000" onChange={(e) => setEditingText(e.target.value)} /><button className="button button-primary small" onClick={() => saveMessage(message._id)}>Guardar</button><button className="button button-quiet small" onClick={() => setEditingId('')}>Cancelar</button></div> : <p>{message.content}</p>}
            </div>
            {String(message.author?._id) === String(user?.id) && editingId !== message._id && <div className="message-actions"><button className="icon-button" onClick={() => { setEditingId(message._id); setEditingText(message.content); }}>Editar</button><button className="icon-button danger-text" onClick={() => deleteMessage(message)}>Eliminar</button></div>}
          </article>)}
        </div>
        <form className="message-composer" onSubmit={send}><textarea placeholder={`Mensaje a #${channel.name}`} aria-label={`Mensaje a ${channel.name}`} value={content} maxLength="4000" onChange={(e) => setContent(e.target.value)} /><div className="composer-footer"><span className="muted">{content.length}/4000</span><button className="button button-primary" disabled={!content.trim()}>Enviar mensaje <span aria-hidden="true">↗</span></button></div></form>
      </section>
    </>}
  </main>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const navigate = useNavigate();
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
  function logout() {
    clearToken();
    setUser(null);
    navigate('/login');
  }

  return <Routes>
    <Route path="/login" element={user ? <Navigate to="/channels" replace /> : <AuthPage mode="login" onAuthenticated={setUser} />} />
    <Route path="/register" element={user ? <Navigate to="/channels" replace /> : <AuthPage mode="register" onAuthenticated={setUser} />} />
    <Route path="/verify-email" element={<VerifyPage />} />
    <Route path="/channels" element={<Protected authReady={authReady}><Shell user={user} onLogout={logout}><ChannelsPage user={user} /></Shell></Protected>} />
    <Route path="/channels/:channelId" element={<Protected authReady={authReady}><Shell user={user} onLogout={logout}><ChannelPage user={user} /></Shell></Protected>} />
    <Route path="*" element={<Navigate to={getToken() ? '/channels' : '/login'} replace />} />
  </Routes>;
}
