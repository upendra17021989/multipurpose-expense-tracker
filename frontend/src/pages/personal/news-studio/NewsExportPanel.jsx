import { useEffect, useState } from 'react'
import { toast } from 'react-toastify'
import axios from '../../../api/client'

export function NewsExportPanel({ projectType, projectId, language, hasScenes, timingMatches = true, saveProject, busy, fingerprint, readiness, onToolsChange }) {
  const [jobs, setJobs] = useState([])
  const [error, setError] = useState('')
  const [toolsError, setToolsError] = useState('')
  const [approved, setApproved] = useState(false)
  const [working, setWorking] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const base = `/news-studio/projects/${projectId}/exports`
  useEffect(() => { setApproved(false) }, [fingerprint])
  useEffect(() => {
    let active = true
    setJobs([]); onToolsChange(null); setError(''); setToolsError(''); setApproved(false)
    if (!projectId) return
    axios.get(`${base}/readiness`).then(({ data }) => { if (active) onToolsChange({ projectId, readiness: data }) }).catch(() => { if (active) setToolsError('Cannot check local rendering tools. Retry below.') })
    const load = () => axios.get(base).then(({ data }) => { if (active) { setJobs(data); setError('') } }).catch(() => { if (active) setError('Cannot refresh exports. Retry below.') })
    load()
    const timer = window.setInterval(load, 3000)
    return () => { active = false; window.clearInterval(timer) }
  }, [base, projectId, refresh, onToolsChange])

  const start = async () => {
    setWorking(true)
    try {
      const saved = await saveProject()
      if (!saved) return
      const { data } = await axios.post(base, { approved, expectedRevision: saved.revision })
      setJobs(current => [data, ...current]); setApproved(false)
      toast.success('Export queued. You can return to this project to check progress.')
    } catch (err) { toast.error(err.response?.data?.message || 'Unable to start export') }
    finally { setWorking(false) }
  }
  const action = async (id, cancel) => {
    if (!cancel && !window.confirm('Delete this export and its downloads?')) return
    setWorking(true)
    try {
      if (cancel) {
        const { data } = await axios.post(`${base}/${id}/cancel`)
        setJobs(current => current.map(job => job.id === id ? data : job))
      } else { await axios.delete(`${base}/${id}`); setJobs(current => current.filter(job => job.id !== id)) }
    } catch (err) { toast.error(err.response?.data?.message || 'Unable to update export') }
    finally { setWorking(false) }
  }
  const download = async (id, kind) => {
    setWorking(true)
    try {
      const { data } = await axios.get(`${base}/${id}/download/${kind}`, { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      const link = document.createElement('a'); link.href = url; link.download = kind === 'video' ? 'news-video.mp4' : kind === 'audio' ? 'news-narration.wav' : 'news-captions.srt'
      document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch { toast.error('Download unavailable. It may have expired; try exporting again.') }
    finally { setWorking(false) }
  }
  const comedyRequiresRemotion = projectType === 'COMEDY' && readiness?.renderer !== 'REMOTION'
  const active = jobs.some(job => ['QUEUED', 'RUNNING'].includes(job.status))
  return <section className="news-preview-panel" aria-labelledby="news-export-title">
    <h3 id="news-export-title">Narration and MP4 export</h3>
    {!projectId ? <p>Save this draft to enable local export.</p> : <>
      <p>{readiness?.message || toolsError || 'Checking local rendering tools...'}</p>
      {readiness && comedyRequiresRemotion && <p role="alert">Animated comedy MP4 export requires the Remotion renderer.</p>}
      {readiness?.renderer && !comedyRequiresRemotion && <p>MP4 export uses {readiness.renderer === 'REMOTION' ? 'the animated Remotion template' : 'the static news-card template'}.</p>}
      {readiness && !readiness.languages.includes(language) && <p role="alert">No installed narration voice for the selected language. Select an available language or install a matching voice on the backend computer.</p>}
      <p>Export saves this draft and uses the narration from each scene. Downloads expire after 24 hours.</p>
      {!hasScenes && <p>Add a scene to enable export.</p>}
      {hasScenes && !timingMatches && <p>Adjust the scene durations to match the project duration before exporting.</p>}
      <label><input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} disabled={working || busy} /> I reviewed the scene narration and have permission to use the images.</label>
      <div className="form-actions"><button type="button" disabled={comedyRequiresRemotion || !approved || !hasScenes || !timingMatches || !readiness?.ready || !readiness?.languages.includes(language) || active || working || busy} onClick={start}>{working ? 'Working...' : 'Save and export MP4'}</button><button type="button" disabled={working || busy} onClick={() => setRefresh(value => value + 1)}>Refresh tools and exports</button></div>
      {error && <p role="alert">{error}</p>}
      {jobs.length === 0 && <p>No exports yet.</p>}
      {jobs.map(job => <article key={job.id} className="news-export-job"><strong>{job.status}</strong> <small>{new Date(job.createdAt).toLocaleString()}</small><p>{job.message}</p><progress value={job.progress} max={100} aria-label="Export progress" /><span> {job.progress}%</span><div className="form-actions">
        {['QUEUED', 'RUNNING'].includes(job.status) ? <button type="button" disabled={working} onClick={() => action(job.id, true)}>Cancel export</button> : <button type="button" disabled={working} onClick={() => action(job.id, false)}>Delete export</button>}
        {job.status === 'SUCCEEDED' && <>{[['video', 'Download MP4'], ['audio', 'Download narration'], ['captions', 'Download captions']].map(([kind, label]) => <button type="button" key={kind} disabled={working} onClick={() => download(job.id, kind)}>{label}</button>)}</>}
      </div></article>)}
    </>}
  </section>
}
