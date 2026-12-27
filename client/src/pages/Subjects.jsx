import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { BookOpen, Plus, X, ChevronDown, ChevronUp, FileText, Video, Image as ImageIcon, Link as LinkIcon, Download, FolderOpen, LoaderCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const typeLabel = { pdf: 'Documento PDF', video: 'Video', image: 'Imagen', link: 'Enlace', other: 'Material' };
const TypeIcon = ({ type }) => type === 'video' ? <Video size={17}/> : type === 'image' ? <ImageIcon size={17}/> : type === 'link' ? <LinkIcon size={17}/> : <FileText size={17}/>;

export default function Subjects() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const [expanded, setExpanded] = useState('');
  const [materials, setMaterials] = useState({});
  const [loadingMaterials, setLoadingMaterials] = useState('');
  const [form, setForm] = useState({ code: '', name: '', year: 1, semester: 1, description: '' });
  const [saving, setSaving] = useState(false);

  async function load() {
    try { setRows((await api.get('/subjects')).data); setError(''); }
    catch (e) { setError(e.response?.data?.message || 'No se pudieron cargar las materias.'); }
  }
  useEffect(() => { load(); }, []);

  async function toggleSubject(subject) {
    if (expanded === subject._id) { setExpanded(''); return; }
    setExpanded(subject._id);
    if (materials[subject._id]) return;
    setLoadingMaterials(subject._id);
    try {
      const { data } = await api.get(`/learning/resources?subject=${subject._id}`);
      setMaterials(prev => ({ ...prev, [subject._id]: data }));
    } catch (e) {
      setMaterials(prev => ({ ...prev, [subject._id]: { error: e.response?.data?.message || 'No se pudieron cargar los materiales.' } }));
    } finally { setLoadingMaterials(''); }
  }

  async function create(e) {
    e.preventDefault(); setSaving(true); setError('');
    try {
      await api.post('/subjects', form); setShow(false);
      setForm({ code: '', name: '', year: 1, semester: 1, description: '' }); await load();
    } catch (e) { setError(e.response?.data?.message || 'No se pudo crear la materia.'); }
    finally { setSaving(false); }
  }

  const groups = [1, 2, 3].flatMap(year => [1, 2].map(semester => ({
    year, semester, items: rows.filter(s => Number(s.year) === year && Number(s.semester) === semester)
  })));

  return <>
    <div className="page-heading subjects-heading">
      <div><span className="eyebrow">PLAN DE ESTUDIOS</span><h1>Materias</h1><p>Explorá las materias y consultá los materiales publicados en cada espacio académico.</p></div>
      {user.role === 'admin' && <button className="primary" onClick={() => setShow(true)}><Plus size={17}/> Nueva materia</button>}
    </div>
    <div className="subjects-hint"><BookOpen size={17}/><span>Seleccioná una materia para desplegar sus apuntes, documentos, videos y demás recursos.</span></div>
    {error && <div className="error">{error}</div>}
    {groups.map(g => <section className="year-section" key={`${g.year}-${g.semester}`}>
      <div className="year-title"><div><span className="year-kicker">TRAYECTO FORMATIVO</span><h2>{g.year}° Año</h2></div><span>{g.semester}° Cuatrimestre</span></div>
      {g.items.length ? <div className="subject-grid">{g.items.map(s => {
        const isOpen = expanded === s._id;
        const list = materials[s._id];
        return <article className={`subject-item ${isOpen ? 'is-expanded' : ''}`} key={s._id}>
          <button className="subject-card" type="button" aria-expanded={isOpen} onClick={() => toggleSubject(s)}>
            <div className="subject-card-top"><div className="subject-symbol"><BookOpen size={20}/></div><span className="subject-code">{s.code}</span></div>
            <div className="subject-meta">MATERIA · {g.year}° AÑO</div>
            <h3>{s.name}</h3>
            <p>{s.teachers?.length ? s.teachers.map(t => t.name).join(', ') : 'Profesor pendiente de asignación'}</p>
            <span className="subject-open-label">{isOpen ? 'Ocultar materiales' : 'Ver materiales'} {isOpen ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}</span>
          </button>
          {isOpen && <div className="subject-materials">
            <div className="materials-title"><div><FolderOpen size={17}/><b>Materiales de la materia</b></div><span>{Array.isArray(list) ? `${list.length} recursos` : 'Biblioteca'}</span></div>
            {loadingMaterials === s._id ? <div className="materials-state"><LoaderCircle className="spin" size={20}/> Cargando materiales...</div>
              : list?.error ? <div className="materials-state materials-error">{list.error}</div>
              : Array.isArray(list) && list.length ? <div className="materials-list">{list.map(item => <a className="material-row" href={item.url} target="_blank" rel="noreferrer" key={item._id}>
                <span className="material-type"><TypeIcon type={item.type}/></span><span className="material-info"><b>{item.title}</b><small>{typeLabel[item.type] || 'Material'}{item.unit ? ` · ${item.unit}` : ''}{item.createdBy?.name ? ` · ${item.createdBy.name}` : ''}</small>{item.description && <em>{item.description}</em>}</span><Download size={16} className="material-download"/>
              </a>)}</div>
              : <div className="materials-state"><FolderOpen size={21}/><b>Todavía no hay materiales publicados</b><span>Cuando el profesor o administrador comparta recursos, aparecerán acá.</span></div>}
          </div>}
        </article>;
      })}</div> : <div className="subjects-empty">No hay materias cargadas en este cuatrimestre.</div>}
    </section>)}
    {show && <div className="modal-backdrop"><form className="modal" onSubmit={create}>
      <button type="button" className="modal-close" onClick={() => setShow(false)}><X/></button><h2>Nueva materia</h2>
      <label>Código<input required value={form.code} onChange={e => setForm({ ...form, code: e.target.value })}/></label>
      <label>Nombre<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label>
      <div className="two-fields"><label>Año<select value={form.year} onChange={e => setForm({ ...form, year: Number(e.target.value) })}><option value="1">1°</option><option value="2">2°</option><option value="3">3°</option></select></label><label>Cuatrimestre<select value={form.semester} onChange={e => setForm({ ...form, semester: Number(e.target.value) })}><option value="1">1°</option><option value="2">2°</option></select></label></div>
      <label>Descripción<textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></label>
      <button className="primary full" disabled={saving}>{saving ? 'Guardando...' : 'Guardar materia'}</button>
    </form></div>}
  </>;
}
