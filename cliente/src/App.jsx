import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';
const WS_URL = API_URL.replace(/^http/, 'ws');

const QUERY_RESUMEN = `{ resumenPagos { totalPagos montoTotal porEstado { estado cantidad montoTotal } } }`;
const QUERY_PAQUETES = `{ pagosPorPaquete { paqueteId nombre cantidad totalRecaudado } }`;

export default function App() {
  const [vista, setVista] = useState('inicio'); // inicio | registro | privacidad | reportes
  const [token, setToken] = useState(localStorage.getItem('dl_token') || '');
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [rol, setRol] = useState(localStorage.getItem('dl_rol') || '');

  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [avisoWS, setAvisoWS] = useState('');

  const [paquetes, setPaquetes] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [fraseIA, setFraseIA] = useState('');
  const [paqueteSel, setPaqueteSel] = useState(1);
  const [montoSel, setMontoSel] = useState(4.99);

  const [tarjeta, setTarjeta] = useState('4242 4242 4242 4242');
  const [cupon, setCupon] = useState('');
  const [estadoCobro, setEstadoCobro] = useState('');
  const [reportes, setReportes] = useState(null);

  const params = new URLSearchParams(window.location.search);
  const refOrigen = params.get('ref');

  useEffect(() => {
    if (refOrigen) setCupon('BIENVENIDA10');
  }, [refOrigen]);

  useEffect(() => {
    cargarPaquetes();
  }, []);

  useEffect(() => {
    if (!token) return;
    cargarPagos();
    const ws = new WebSocket(`${WS_URL}/ws?token=${token}`);
    ws.onmessage = (ev) => {
      try {
        const av = JSON.parse(ev.data);
        setAvisoWS(`Aviso en tiempo real: pago #${av.id} -> ${av.tipo} (${av.estado})`);
        cargarPagos();
      } catch { /* ignorar */ }
    };
    return () => ws.close();
  }, [token]);

  async function cargarPaquetes() {
    setCargando(true);
    setError('');
    try {
      const r = await fetch(`${API_URL}/paquetes`);
      if (!r.ok) throw new Error();
      setPaquetes(await r.json());
    } catch {
      setError('Ocurrió un problema al conectar con el servidor. Inténtalo de nuevo.');
    } finally {
      setCargando(false);
    }
  }

  async function cargarPagos() {
    setCargando(true);
    setError('');
    try {
      const r = await fetch(`${API_URL}/pagos`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error();
      setPagos(await r.json());
    } catch {
      setError('Ocurrió un problema al conectar con el servidor. Inténtalo de nuevo.');
    } finally {
      setCargando(false);
    }
  }

  async function iniciarSesion(e) {
    e.preventDefault();
    setError('');
    try {
      const r = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, clave }),
      });
      const data = await r.json();
      if (!r.ok) return setError(data.error || 'Credenciales incorrectas.');
      const payload = JSON.parse(atob(data.token.split('.')[1]));
      localStorage.setItem('dl_token', data.token);
      localStorage.setItem('dl_rol', payload.rol);
      setToken(data.token);
      setRol(payload.rol);
      setVista('inicio');
    } catch {
      setError('Ocurrió un problema al conectar con el servidor. Inténtalo de nuevo.');
    }
  }

  async function usarAsistenteIA() {
    setError('');
    try {
      const r = await fetch(`${API_URL}/pagos/interpretar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ texto: fraseIA }),
      });
      const data = await r.json();
      if (!r.ok) return setError(data.error || 'El asistente no está disponible.');
      setPaqueteSel(data.paquete_gemas_id);
      setMontoSel(data.monto);
    } catch {
      setError('Ocurrió un problema al conectar con el servidor. Inténtalo de nuevo.');
    }
  }

  async function crearPago() {
    setError('');
    try {
      const r = await fetch(`${API_URL}/pagos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ paquete_gemas_id: Number(paqueteSel), monto: Number(montoSel) }),
      });
      const data = await r.json();
      if (!r.ok) return setError(data.error || 'No se pudo registrar el pago.');
      cargarPagos();
    } catch {
      setError('Ocurrió un problema al conectar con el servidor. Inténtalo de nuevo.');
    }
  }

  async function pagarConTarjeta(id) {
    setError('');
    setEstadoCobro('');
    try {
      const r = await fetch(`${API_URL}/pagos/${id}/cobrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ tarjeta, cupon }),
      });
      const data = await r.json();
      if (!r.ok) return setError(data.error || 'No se pudo procesar el cobro.');
      setEstadoCobro('Pago pendiente');
    } catch {
      setError('Ocurrió un problema al conectar con el servidor. Inténtalo de nuevo.');
    }
  }

  async function cambiarEstado(id, estado) {
    setError('');
    try {
      const r = await fetch(`${API_URL}/pagos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ estado }),
      });
      const data = await r.json();
      if (!r.ok) return setError(data.error || 'No se pudo cambiar el estado.');
      cargarPagos();
    } catch {
      setError('Ocurrió un problema al conectar con el servidor. Inténtalo de nuevo.');
    }
  }

  async function cargarReportes() {
    setVista('reportes');
    setError('');
    try {
      const r1 = await fetch(`${API_URL}/graphql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ query: QUERY_RESUMEN }),
      });
      const r2 = await fetch(`${API_URL}/graphql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ query: QUERY_PAQUETES }),
      });
      const d1 = await r1.json();
      const d2 = await r2.json();
      if (!r1.ok || d1.errors) return setError('No tienes permiso para ver reportes.');
      setReportes({ resumen: d1.data.resumenPagos, paquetes: d2.data.pagosPorPaquete });
    } catch {
      setError('Ocurrió un problema al conectar con el servidor. Inténtalo de nuevo.');
    }
  }

  function cerrarSesion() {
    localStorage.clear();
    setToken('');
    setRol('');
    setPagos([]);
    setReportes(null);
  }

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: 20, fontFamily: 'sans-serif' }}>
      <header style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 20 }}>
        <h1>DoubleLevel</h1>
        <button onClick={() => setVista('inicio')}>Inicio</button>
        <button onClick={() => setVista('registro')}>Registro</button>
        <button onClick={() => setVista('privacidad')}>Aviso de privacidad</button>
        {rol === 'admin' && <button onClick={cargarReportes}>Reportes GraphQL</button>}
        {token && <button onClick={cerrarSesion}>Salir ({rol})</button>}
      </header>

      {refOrigen && (
        <div style={{ padding: 10, background: '#eef', marginBottom: 16 }}>
          Llegaste desde <strong>{refOrigen}</strong>. Tu cupón de bienvenida:{' '}
          <strong data-cupon="BIENVENIDA10">BIENVENIDA10</strong> (10% de descuento).
        </div>
      )}

      {avisoWS && <div style={{ padding: 10, background: '#dfd', marginBottom: 16 }}>{avisoWS}</div>}
      {cargando && <p>Cargando datos...</p>}
      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {vista === 'privacidad' && (
        <section>
          <h2>Aviso de privacidad</h2>
          <h3>Qué datos pedimos</h3>
          <p>Solicitamos únicamente tu nombre de usuario y correo para gestionar tu cuenta y tus compras de gemas. Nunca pedimos número de cédula.</p>
          <h3>Para qué los usamos</h3>
          <p>Para autenticar tu sesión, registrar tus pedidos de paquetes de gemas y notificarte cambios de estado en tiempo real.</p>
          <h3>Quién los ve</h3>
          <p>Solo tú puedes ver tus propios pagos; el rol administrador los visualiza únicamente para verificar comprobantes y emitir reportes.</p>
          <h3>Analítica</h3>
          <p>Usamos Cloudflare Web Analytics (analítica web de terceros sin cookies) para medir visitas y conversiones desde redes sociales.</p>
          <h3>Inteligencia artificial</h3>
          <p>El asistente de compras envía únicamente la frase que escribes en el campo de sugerencia a un proveedor externo de IA (Google Gemini o Groq), sin tu nombre ni correo. En el nivel gratuito el proveedor puede usar ese texto para mejorar su servicio.</p>
          <h3>Contacto</h3>
          <p>Aceptar ser contactado para una pregunta corta sobre tu experiencia es completamente opcional.</p>
        </section>
      )}

      {vista === 'registro' && (
        <section>
          <h2>Registro de jugador</h2>
          <p>Crea tu cuenta para participar en DoubleLevel.</p>
          <label style={{ display: 'block', marginBottom: 8 }}>
            <input type="checkbox" /> ¿Podemos escribirte para una pregunta corta sobre tu experiencia? (opcional)
          </label>
          <p>
            Al registrarte aceptas nuestro{' '}
            <a href="#privacidad" onClick={(e) => { e.preventDefault(); setVista('privacidad'); }}>
              Aviso de privacidad
            </a>.
          </p>
        </section>
      )}

      {vista === 'reportes' && rol === 'admin' && (
        <section>
          <h2>Reportes administrativos (GraphQL)</h2>
          {!reportes ? <p>No hay registros disponibles.</p> : (
            <div>
              <p>Total de pagos: <strong>{reportes.resumen.totalPagos}</strong> | Monto total: <strong>${reportes.resumen.montoTotal.toFixed(2)}</strong></p>
              <h3>Por estado</h3>
              <ul>
                {reportes.resumen.porEstado.map((e) => (
                  <li key={e.estado}>{e.estado}: {e.cantidad} pagos (${e.montoTotal.toFixed(2)})</li>
                ))}
              </ul>
              <h3>Por paquete</h3>
              <ul>
                {reportes.paquetes.map((p) => (
                  <li key={p.paqueteId}>{p.nombre}: {p.cantidad} ventas (${p.totalRecaudado.toFixed(2)})</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {vista === 'inicio' && (
        <>
          {!token ? (
            <form onSubmit={iniciarSesion} style={{ marginBottom: 24 }}>
              <h2>Iniciar sesión</h2>
              <input placeholder="Usuario (ana / luis)" value={usuario} onChange={(e) => setUsuario(e.target.value)} />{' '}
              <input type="password" placeholder="Contraseña" value={clave} onChange={(e) => setClave(e.target.value)} />{' '}
              <button type="submit">Entrar</button>
            </form>
          ) : (
            <section style={{ marginBottom: 24 }}>
              <h2>Asistente IA de compras</h2>
              <input
                style={{ width: '65%' }}
                placeholder="Ej: quiero el cofre real de 1200 gemas"
                value={fraseIA}
                onChange={(e) => setFraseIA(e.target.value)}
              />{' '}
              <button onClick={usarAsistenteIA}>Sugerir con IA</button>

              <h3>Nuevo pedido de paquete</h3>
              <select value={paqueteSel} onChange={(e) => {
                const id = Number(e.target.value);
                setPaqueteSel(id);
                const found = paquetes.find((p) => p.id === id);
                if (found) setMontoSel(found.precio);
              }}>
                {paquetes.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre} (${p.precio})</option>
                ))}
              </select>{' '}
              <button onClick={crearPago}>Registrar pedido</button>
            </section>
          )}

          <h2>Paquetes de gemas</h2>
          {paquetes.length === 0 ? <p>No hay registros disponibles.</p> : (
            <ul>
              {paquetes.map((p) => <li key={p.id}>{p.nombre} — {p.cantidad_gemas} gemas (${p.precio})</li>)}
            </ul>
          )}

          {token && (
            <section>
              <h2>Pago de prueba</h2>
              <p>Tarjetas simuladas: aprobada <code>4242 4242 4242 4242</code> | rechazada <code>4000 0000 0000 0002</code></p>
              <input value={tarjeta} onChange={(e) => setTarjeta(e.target.value)} placeholder="Tarjeta de prueba" />{' '}
              <input value={cupon} onChange={(e) => setCupon(e.target.value)} placeholder="Cupón (BIENVENIDA10)" />
              {estadoCobro && <p><strong>{estadoCobro}</strong></p>}

              <h2>Pagos registrados</h2>
              {pagos.length === 0 ? <p>No hay registros disponibles.</p> : (
                <ul>
                  {pagos.map((p) => (
                    <li key={p.id} style={{ marginBottom: 8 }}>
                      Pago #{p.id} — Paquete {p.paquete_gemas_id} — ${p.monto} — Estado: <strong>{p.estado}</strong>{' '}
                      {p.estado === 'pago_por_verificar' && (
                        <button onClick={() => pagarConTarjeta(p.id)}>Pagar ahora</button>
                      )}{' '}
                      {rol === 'admin' && p.estado === 'pendiente' && (
                        <button onClick={() => cambiarEstado(p.id, 'pago_por_verificar')}>Pasar a verificación</button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}