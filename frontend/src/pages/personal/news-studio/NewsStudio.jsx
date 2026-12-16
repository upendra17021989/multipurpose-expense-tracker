import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom'
import { toast } from 'react-toastify'
import axios from '../../../api/client'
import { useAuthStore } from '../../../store/authStore'
import { Shell } from '../../DashboardRouter'
import { buildChatGPTPrompt, buildStoryboardTemplate, parseChatGPTImport, splitScriptIntoScenes } from './chatgptWorkflow'
import { NewsSceneImage, StoryboardPreview } from './StoryboardPreview'
import { NewsExportPanel } from './NewsExportPanel'
import { NewsNarrationPreview } from './NewsNarrationPreview'

const base = '/news-studio/projects'
const empty = { title: '', sourceText: '', sourceUrl: '', script: '', language: 'en', durationSeconds: 45, videoFormat: 'VERTICAL', scenes: [] }

export const NewsStudio = () => {
  const account = useAuthStore(state => state.currentAccount)
  const { projectId } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const editor = Boolean(projectId) || pathname.endsWith('/new')
  const allowed = account?.accountType === 'INDIVIDUAL'
  const [projects, setProjects] = useState([])
  const [form, setForm] = useState(empty)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState('')
  const [promptVisible, setPromptVisible] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [imageIds, setImageIds] = useState([])
  const [imageError, setImageError] = useState('')
  const [activeScene, setActiveScene] = useState(0)
  const editorForm = useRef(null)
  const pendingSceneFocus = useRef(null)

  useEffect(() => {
    const field = pendingSceneFocus.current
    if (!field || field.closest('[hidden]')) return
    pendingSceneFocus.current = null
    field.focus()
    field.reportValidity()
  }, [activeScene])

  useEffect(() => {
    let active = true
    setImageIds([]); setImageError('')
    if (allowed && projectId) axios.get(`${base}/${projectId}/images`)
      .then(({ data }) => { if (active) setImageIds(data) })
      .catch(() => { if (active) setImageError('Unable to load the image library. Reopen the project to retry.') })
    return () => { active = false }
  }, [allowed, account?.id, projectId])

  useEffect(() => {
    let active = true
    setError('')
    setForm(empty)
    setActiveScene(0)
    pendingSceneFocus.current = null
    setImportText('')
    setImportError('')
    setPromptVisible(false)
    setLoading(true)
    if (!allowed || (editor && !projectId)) { setLoading(false); return () => { active = false } }
    axios.get(projectId ? `${base}/${projectId}` : base)
      .then(({ data }) => {
        if (!active) return
        if (projectId) setForm(Object.fromEntries(Object.keys(empty).map(key => [key, data[key] ?? empty[key]])))
        else setProjects(data)
      })
      .catch(err => { if (active) setError(err.response?.data?.message || 'Unable to load news projects. Please try again.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [allowed, account?.id, editor, projectId])

  const change = (key, value) => setForm(current => ({ ...current, [key]: value }))
  const editScene = (index, key, value) => setForm(current => ({ ...current, scenes: current.scenes.map((scene, i) => i === index ? { ...scene, [key]: value } : scene) }))
  const uploadImage = async (index, file) => {
    if (!file) return
    if (!projectId) { toast.error('Save the draft before uploading images'); return }
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) { toast.error('Choose a PNG or JPEG up to 2 MB'); return }
    setUploading(true)
    try {
      const data = new FormData(); data.append('file', file)
      const response = await axios.post(`${base}/${projectId}/images`, data, { headers: { 'Content-Type': 'multipart/form-data' } })
      editScene(index, 'imageId', response.data.id)
      setImageIds(ids => [...ids, response.data.id])
      toast.success('Image uploaded. Save the draft to keep its scene assignment.')
    } catch (err) { toast.error(err.response?.data?.message || 'Unable to upload image') }
    finally { setUploading(false) }
  }
  const deleteImage = async id => {
    if (!window.confirm('Delete this image from the project and detach it from every scene?')) return
    setUploading(true)
    try {
      await axios.delete(`${base}/${projectId}/images/${id}`)
      setImageIds(ids => ids.filter(value => value !== id))
      setForm(current => ({ ...current, scenes: current.scenes.map(scene => scene.imageId === id ? { ...scene, imageId: null } : scene) }))
      toast.success('Image deleted')
    } catch (err) { toast.error(err.response?.data?.message || 'Unable to delete image') }
    finally { setUploading(false) }
  }
  const copyPrompt = async () => {
    if (!form.sourceText.trim()) { toast.error('Add news source text first'); return }
    setPromptVisible(true)
    try { await navigator.clipboard.writeText(buildChatGPTPrompt(form)); toast.success('Prompt copied. Paste it into ChatGPT.') }
    catch { toast.info('Select and copy the prompt shown below.') }
  }
  const importResponse = () => {
    setImportError('')
    try {
      const result = parseChatGPTImport(importText, form.durationSeconds, form.language)
      if ((form.script.trim() || form.scenes.length) && !window.confirm('Replace the current script and scenes with this import?')) return
      setForm(current => ({ ...current, ...result }))
      setActiveScene(0)
      setImportText('')
      toast.success('Imported. Review the facts, edit the scenes and save your draft.')
    } catch (err) { setImportError(err.message) }
  }
  const splitScript = () => {
    try {
      const scenes = splitScriptIntoScenes(form.script, form.durationSeconds, form.language)
      if (form.scenes.length && !window.confirm('Replace the current scenes with scenes from the full script?')) return
      change('scenes', scenes)
      setActiveScene(0)
      toast.success('Scenes created. Review the headlines and check narration timing.')
    } catch (err) { toast.error(err.message) }
  }
  const save = async event => {
    event?.preventDefault()
    setSaving(true)
    try {
      if (form.scenes.length && form.scenes.reduce((sum, scene) => sum + Number(scene.durationSeconds), 0) !== Number(form.durationSeconds)) throw new Error('Scene durations must add up to the project duration')
      const payload = { ...form, title: form.title.trim(), sourceText: form.sourceText.trim(), durationSeconds: Number(form.durationSeconds), sourceUrl: form.sourceUrl.trim() || null }
      const { data } = projectId ? await axios.put(`${base}/${projectId}`, payload) : await axios.post(base, payload)
      toast.success('News draft saved')
      navigate(`/personal/news-studio/${data.id}`, { replace: true })
      return data
    } catch (err) { toast.error(err.response?.data?.message || err.message || 'Unable to save news draft'); return null }
    finally { setSaving(false) }
  }
  const remove = async () => {
    if (!window.confirm('Delete this news draft?')) return
    setSaving(true)
    try { await axios.delete(`${base}/${projectId}`); toast.success('News draft deleted'); navigate('/personal/news-studio') }
    catch (err) { toast.error(err.response?.data?.message || 'Unable to delete news draft') }
    finally { setSaving(false) }
  }

  const sceneSeconds = form.scenes.reduce((sum, scene) => sum + Number(scene.durationSeconds), 0)
  const remainingSeconds = Number(form.durationSeconds) - sceneSeconds
  const storyboardTemplate = buildStoryboardTemplate(form.durationSeconds)
  const copyStoryboardTemplate = async () => {
    try {
      await navigator.clipboard.writeText(storyboardTemplate)
      toast.success('Storyboard JSON template copied')
    } catch {
      toast.info('Select and copy the JSON template shown below.')
    }
  }

  const moveScene = (index, offset) => {
    const scenes = [...form.scenes]
    const nextIndex = index + offset
    scenes[index] = form.scenes[nextIndex]
    scenes[nextIndex] = form.scenes[index]
    change('scenes', scenes)
    setActiveScene(nextIndex)
  }

  const switchSceneWithKeyboard = (event, index) => {
    const count = form.scenes.length
    const next = {
      ArrowLeft: (index + count - 1) % count,
      ArrowRight: (index + 1) % count,
      Home: 0,
      End: count - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActiveScene(next)
    document.getElementById(`news-scene-tab-${next}`)?.focus()
  }

  const revealInvalidScene = event => {
    const panel = event.target.closest('[role="tabpanel"][hidden]')
    if (!panel) return
    event.preventDefault()
    const firstInvalid = editorForm.current.querySelector('input:invalid, select:invalid, textarea:invalid')
    if (event.target === firstInvalid) {
      pendingSceneFocus.current = event.target
      setActiveScene(Number(panel.dataset.sceneIndex))
    }
  }

  return <Shell title="AI News Studio" eyebrow="Personal module" actions={allowed && <Link className="button-link" to={editor ? '/personal/news-studio' : '/personal/news-studio/new'}>{editor ? 'All projects' : 'New project'}</Link>}>
    {!allowed ? <p>AI News Studio is available only for Individual accounts.</p> : <>
      <section className="alert-panel"><strong>Create with your ChatGPT subscription</strong><p>Copy a prompt, import your storyboard, upload images, preview scenes and export with local narration. No paid API is required. Local tools run on the backend computer.</p></section>
      {loading ? <p role="status">Loading news projects...</p> : error ? <p role="alert">{error}</p> : editor ?
        <form ref={editorForm} className="form-panel" onSubmit={save} onInvalidCapture={revealInvalidScene}>
          <h2>{projectId ? 'Edit news draft' : 'Create news draft'}</h2>
          <fieldset disabled={saving || uploading} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="form-grid">
              <label>Project title<input required maxLength={160} value={form.title} onChange={e => change('title', e.target.value)} /></label>
              <label>Source URL (optional)<input type="url" pattern="[Hh][Tt][Tt][Pp][Ss]?://.*" maxLength={2048} value={form.sourceUrl} onChange={e => change('sourceUrl', e.target.value)} placeholder="https://example.com/article" /></label>
              <label>Language<select value={form.language} onChange={e => change('language', e.target.value)}><option value="en">English</option><option value="hi">Hindi</option><option value="mr">Marathi</option></select></label>
              <label>Duration (seconds)<input type="number" required min={30} max={60} value={form.durationSeconds} onChange={e => change('durationSeconds', e.target.value)} /></label>
              <label>Video format<select value={form.videoFormat} onChange={e => change('videoFormat', e.target.value)}><option value="VERTICAL">Vertical (9:16)</option><option value="LANDSCAPE">Landscape (16:9)</option></select></label>
              <label className="document-wide">News source text<textarea rows={8} required maxLength={30000} value={form.sourceText} onChange={e => change('sourceText', e.target.value)} placeholder="Paste the news material here. Source links are saved as references; articles are not imported yet." /></label>
              <div className="document-wide">
                <label>Full script (optional)<textarea rows={8} maxLength={15000} value={form.script} onChange={e => change('script', e.target.value)} placeholder="Write or paste your script to create scenes." /></label>
                <button type="button" onClick={splitScript} disabled={!form.script.trim()}>Split script into scenes</button>
              </div>
            </div>
            <section aria-labelledby="chatgpt-workflow-title">
              <h3 id="chatgpt-workflow-title">Use ChatGPT</h3>
              <p>1. Copy the prompt. 2. Paste it into ChatGPT. 3. Paste its JSON storyboard or plain narration below. Your source text is included in the prompt; you choose what to share.</p>
              <div className="form-actions"><button type="button" onClick={copyPrompt}>Copy ChatGPT prompt</button><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Open ChatGPT</a></div>
              {promptVisible && <label>Prompt to copy<textarea readOnly rows={8} value={buildChatGPTPrompt(form)} onFocus={e => e.target.select()} /></label>}
              <details className="news-storyboard-template">
                <summary>Storyboard JSON template</summary>
                <p>Replace the sample text with your scene content. Keep the scene durations equal to the project duration. The importer combines the scene narrations into a full script.</p>
                <textarea aria-label="Storyboard JSON template" readOnly rows={12} value={storyboardTemplate} onFocus={e => e.target.select()} />
                <button type="button" onClick={copyStoryboardTemplate}>Copy JSON template</button>
              </details>
              <label>ChatGPT response<textarea rows={6} maxLength={120000} value={importText} onChange={e => setImportText(e.target.value)} placeholder="Paste JSON storyboard or plain narration text" /></label>
              <button type="button" onClick={importResponse}>Import script/storyboard</button>
              {importError && <p role="alert">{importError}</p>}
              <p>Plain narration creates scenes with suggested durations. Imports stay in this editor until you save the draft.</p>
            </section>
            <section className="news-storyboard" aria-labelledby="news-scenes-title">
              <div className="news-storyboard-heading">
                <div>
                  <h3 id="news-scenes-title">Storyboard scenes</h3>
                  <p>{form.scenes.length} {form.scenes.length === 1 ? 'scene' : 'scenes'} · {sceneSeconds} / {form.durationSeconds} seconds</p>
                </div>
                <button className="primary" type="button" disabled={form.scenes.length >= 20} onClick={() => {
                  setActiveScene(form.scenes.length)
                  change('scenes', [...form.scenes, { headline: '', narration: '', visualPrompt: '', durationSeconds: Math.max(1, Math.min(60, remainingSeconds || 5)) }])
                }}>+ Add scene</button>
              </div>
              <progress className="news-storyboard-progress" aria-label="Storyboard duration" value={sceneSeconds} max={Number(form.durationSeconds) || 1} />
              <p className="news-storyboard-timing">{remainingSeconds > 0 ? `${remainingSeconds}s left to fill` : remainingSeconds < 0 ? `${-remainingSeconds}s over the project duration` : 'Scene timing matches the project duration'}</p>
              {imageError && <p role="alert">{imageError}</p>}
              {!form.scenes.length && <p className="news-storyboard-empty">Add your first scene or import a storyboard above.</p>}
              {form.scenes.length > 0 && <div className="news-scene-tabs" role="tablist" aria-label="Storyboard scenes">
                {form.scenes.map((scene, index) => <button key={index} id={`news-scene-tab-${index}`} type="button" role="tab"
                  aria-selected={activeScene === index} aria-controls={`news-scene-panel-${index}`} tabIndex={activeScene === index ? 0 : -1}
                  title={scene.headline || undefined} onClick={() => setActiveScene(index)} onKeyDown={event => switchSceneWithKeyboard(event, index)}>
                  Scene {index + 1}
                </button>)}
              </div>}
              {form.scenes.map((scene, index) => <article key={index} className="news-scene-card" role="tabpanel" id={`news-scene-panel-${index}`}
                aria-labelledby={`news-scene-tab-${index}`} hidden={activeScene !== index} data-scene-index={index}>
                <header className="news-scene-card-heading">
                  <h4 id={`news-scene-${index}`}>Scene {index + 1}</h4>
                  <div className="news-scene-actions">
                    <button type="button" disabled={index === 0} aria-label={`Move scene ${index + 1} up`} onClick={() => moveScene(index, -1)}>↑</button>
                    <button type="button" disabled={index === form.scenes.length - 1} aria-label={`Move scene ${index + 1} down`} onClick={() => moveScene(index, 1)}>↓</button>
                    <button type="button" aria-label={`Remove scene ${index + 1}`} onClick={() => {
                      setActiveScene(Math.max(0, Math.min(index, form.scenes.length - 2)))
                      change('scenes', form.scenes.filter((_, i) => i !== index))
                    }}>Remove</button>
                  </div>
                </header>
                <div className="news-scene-card-body">
                  <div className="news-scene-media">
                    <div className={`news-scene-still ${form.videoFormat === 'LANDSCAPE' ? 'landscape' : ''}`}>
                      {(scene.imageId || projectId) ? <NewsSceneImage projectId={projectId} imageId={scene.imageId} /> : <span className="news-image-placeholder">No image yet</span>}
                      <span className="news-scene-duration">{scene.durationSeconds}s</span>
                    </div>
                    {projectId ? <>
                      <label>Upload image<input type="file" accept="image/png,image/jpeg" onChange={e => { uploadImage(index, e.target.files?.[0]); e.target.value = '' }} /></label>
                      <small>PNG or JPEG. Up to 2 MB and 4 million pixels. Use images you have permission to use.</small>
                      {(imageIds.length > 0 || scene.imageId) && <label>Project image<select value={scene.imageId || ''} onChange={e => editScene(index, 'imageId', e.target.value ? Number(e.target.value) : null)}><option value="">No image</option>{imageIds.map(id => <option key={id} value={id}>Image {id}</option>)}</select></label>}
                    </> : <small>Save the draft to enable image uploads.</small>}
                  </div>
                  <div className="news-scene-fields">
                    <div className="news-scene-title-fields">
                      <label>Headline<input required maxLength={160} value={scene.headline} onChange={e => editScene(index, 'headline', e.target.value)} /></label>
                      <label>Duration (s)<input required type="number" min={1} max={60} value={scene.durationSeconds} onChange={e => editScene(index, 'durationSeconds', Number(e.target.value))} /></label>
                    </div>
                    <label>Narration<textarea required rows={4} maxLength={3000} value={scene.narration} onChange={e => editScene(index, 'narration', e.target.value)} /></label>
                    <NewsNarrationPreview key={JSON.stringify([projectId, form.language, scene.narration, scene.durationSeconds])} projectId={projectId} language={form.language} narration={scene.narration} durationSeconds={scene.durationSeconds} sceneNumber={index + 1} active={activeScene === index} />
                    <details>
                      <summary>Image prompt</summary>
                      <textarea aria-label={`Image prompt for scene ${index + 1}`} rows={3} maxLength={2000} value={scene.visualPrompt} onChange={e => editScene(index, 'visualPrompt', e.target.value)} />
                    </details>
                  </div>
                </div>
              </article>)}
              {form.scenes.length > 0 && <button type="button" onClick={() => { const script = form.scenes.map(scene => scene.narration).join('\n\n'); if (script.length > 15000) { toast.error('Combined narration exceeds 15,000 characters'); return } if (form.script.trim() && !window.confirm('Replace the script with scene narration?')) return; change('script', script) }}>Use scene narration as script</button>}
            </section>
            {imageIds.length > 0 && <details><summary>Image library ({imageIds.length}/20)</summary><p>Images are stored immediately. Scene assignments are kept when you save the draft.</p><div className="news-scene-buttons">{imageIds.map(id => <div key={id}><div className="news-image-thumbnail"><NewsSceneImage projectId={projectId} imageId={id} /></div><button type="button" onClick={() => deleteImage(id)}>Delete image {id}</button></div>)}</div></details>}
            {uploading && <p role="status">Uploading image...</p>}
            <StoryboardPreview scenes={form.scenes} videoFormat={form.videoFormat} projectId={projectId} sourceUrl={form.sourceUrl} language={form.language} />
            <NewsExportPanel projectId={projectId} language={form.language} hasScenes={form.scenes.length > 0} saveProject={() => editorForm.current?.reportValidity() ? save() : null} busy={saving || uploading} fingerprint={JSON.stringify(form)} />
            <div className="form-actions"><button className="primary" type="submit">{saving ? 'Saving...' : 'Save draft'}</button>{projectId && <button type="button" className="danger" onClick={remove}>Delete draft</button>}</div>
          </fieldset>
        </form> : <section className="form-panel"><h2>Your projects</h2>{projects.length === 0 ? <p>No news projects yet. Create your first draft to get started.</p> : <ul>{projects.map(project => <li key={project.id}><Link to={`/personal/news-studio/${project.id}`}>{project.title}</Link> — Draft · {project.durationSeconds}s · {project.language.toUpperCase()}</li>)}</ul>}</section>}
    </>}
  </Shell>
}
