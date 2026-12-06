import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
import { ProductPhotoEditor } from '../../components/ProductPhotoEditor'
import { photoBudgetError, productThumbnail } from '../../lib/productPhotos'
import { useProductImageCrop } from '../../hooks/useProductImageCrop'
import { Link } from 'react-router-dom'
import { emsApi, type AdminCatalogPage } from '../../lib/api'
import { useApp } from '../../context/AppContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatCurrency } from '../../lib/format'
import type { Merchandise } from '../../types'

interface MerchandiseForm {
  name: string
  description: string
  imageUrl: string
  additionalImages: string[]
  price: string
  stock: string
  category: string
  section: 'merch' | 'cards'
  game: string
  setName: string
  rarity: string
  condition: string
  cardNumber: string
  tags: string
  published: boolean
}

const blankForm = (): MerchandiseForm => ({ name: '', description: '', imageUrl: '', additionalImages: [], price: '', stock: '0', category: '', section: 'merch', game: '', setName: '', rarity: '', condition: 'Near Mint', cardNumber: '', tags: '', published: false })
const fromItem = (item: Merchandise): MerchandiseForm => ({ name: item.name, description: item.description, imageUrl: item.imageUrl, additionalImages: item.additionalImages ?? [], price: String(item.price), stock: String(item.stock), category: item.category, section: item.section === 'singles' ? 'cards' : 'merch', game: item.game ?? '', setName: item.setName ?? '', rarity: item.rarity ?? '', condition: item.condition ?? 'Near Mint', cardNumber: item.cardNumber ?? '', tags: item.tags.join(', '), published: item.published })

export function AdminMerchandisePage() {
  usePageTitle('Admin merchandise')
  const { emsRole, addMerchandise, updateMerchandise, archiveMerchandise, addSingle, updateSingle, archiveSingle } = useApp()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingSection, setEditingSection] = useState<'merch' | 'singles' | null>(null)
  const [form, setForm] = useState<MerchandiseForm>(blankForm)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [search, setSearch] = useState('')
  const [sectionFilter, setSectionFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [stockFilter, setStockFilter] = useState('all')
  const [catalogBusy, setCatalogBusy] = useState(false)
  const [catalogError, setCatalogError] = useState('')
  const [catalogFeedback, setCatalogFeedback] = useState('')
  const catalogAction = useRef(false)
  const savingRef = useRef(false)
  const creationKey = useRef<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [gallerySession, setGallerySession] = useState(0)
  const [photosBusy, setPhotosBusy] = useState(false)
  const [coverBusy, setCoverBusy] = useState(false)
  const coverReading = useRef(false)
  const coverSession = useRef(0)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const { cropImage, cropDialog } = useProductImageCrop(form.section === 'cards' ? 5 / 6 : 4 / 3)
  const [imageMode, setImageMode] = useState<'url' | 'upload'>('url')
  const [isDraggingImage, setIsDraggingImage] = useState(false)
  const imageInput = useRef<HTMLInputElement>(null)
  const [catalog, setCatalog] = useState<AdminCatalogPage>({ items: [], total: 0, allTotal: 0, categories: [], games: [] })
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setCatalogLoading(true)
    setCatalogError('')
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ section: sectionFilter, status: statusFilter, stock: stockFilter,
        category: categoryFilter, q: search.trim(), limit: String(pageSize), offset: String((page - 1) * pageSize) })
      emsApi.catalogAdmin(params, controller.signal).then((result) => {
        if (controller.signal.aborted) return
        const lastPage = Math.max(1, Math.ceil(result.total / pageSize))
        if (page > lastPage) { setPage(lastPage); return }
        setCatalog(result)
      }).catch((cause: unknown) => {
        if (!controller.signal.aborted) setCatalogError(cause instanceof Error ? cause.message : 'Unable to load catalog.')
      }).finally(() => { if (!controller.signal.aborted) setCatalogLoading(false) })
    }, 300)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [sectionFilter, statusFilter, stockFilter, categoryFilter, search, pageSize, page, revision])
  const categories = catalog.categories
  const cardGames = catalog.games
  const pageCount = Math.max(1, Math.ceil(catalog.total / pageSize))
  const currentPage = page
  const pageStart = (page - 1) * pageSize
  const visibleListings = catalog.items
  const hasFilters = Boolean(search || sectionFilter !== 'all' || statusFilter !== 'all' || categoryFilter !== 'all' || stockFilter !== 'all')
  const resetFilters = () => { setPage(1); setSearch(''); setSectionFilter('all'); setStatusFilter('all'); setCategoryFilter('all'); setStockFilter('all') }
  const changeListing = async (item: Merchandise, action: 'publish' | 'delete') => {
    if (savingRef.current || catalogAction.current || (action === 'delete' && emsRole !== 'admin')) return
    if (action === 'delete' && !window.confirm(`Delete "${item.name}" from the EMS catalog? It will disappear from the shop and this list. Order history and shared POS records will be retained.`)) return
    catalogAction.current = true
    setCatalogBusy(true)
    setCatalogError('')
    setCatalogFeedback('')
    try {
      if (action === 'delete') {
        await (item.section === 'singles' ? archiveSingle(item.id) : archiveMerchandise(item.id))
        if (editingId === item.id && editingSection === (item.section === 'singles' ? 'singles' : 'merch')) cancelEdit()
        setCatalogFeedback(`${item.name} deleted from the catalog.`)
      } else {
        await (item.section === 'singles' ? updateSingle(item.id, { published: !item.published }) : updateMerchandise(item.id, { published: !item.published }))
        if (editingId === item.id && editingSection === (item.section === 'singles' ? 'singles' : 'merch')) setForm((current) => ({ ...current, published: !item.published }))
        setCatalogFeedback(`${item.name} ${item.published ? 'unpublished' : 'published'}.`)
      }
    } catch (cause) {
      setCatalogError(cause instanceof Error ? cause.message : 'Unable to update listing.')
    } finally { catalogAction.current = false; setCatalogBusy(false); setRevision((value) => value + 1) }
  }

  const startEdit = (item: Merchandise) => {
    if (savingRef.current) return
    creationKey.current = null
    coverSession.current += 1; setGallerySession((value) => value + 1); setPhotosBusy(false); setEditingId(item.id); setEditingSection(item.section === 'singles' ? 'singles' : 'merch'); setForm(fromItem(item)); setImageMode(item.imageUrl.startsWith('data:image/') ? 'upload' : 'url'); setError('')
  }
  const cancelEdit = () => {
    if (savingRef.current) return
    creationKey.current = null
    coverSession.current += 1; setGallerySession((value) => value + 1); setPhotosBusy(false); setEditingId(null); setEditingSection(null); setForm(blankForm()); setImageMode('url'); setError('')
  }
  const cropExistingCover = async () => {
    if (!form.imageUrl || coverReading.current || photosBusy) return
    const session = coverSession.current
    coverReading.current = true
    setCoverBusy(true)
    try {
      const cropped = await cropImage(form.imageUrl)
      if (!cropped || !mounted.current || session !== coverSession.current) return
      const problem = photoBudgetError(cropped, form.additionalImages)
      if (problem) { setError(problem); return }
      setForm((current) => ({ ...current, imageUrl: cropped }))
      setImageMode('upload')
      setError('')
    } finally {
      coverReading.current = false
      if (mounted.current) setCoverBusy(false)
    }
  }
  const useImageFile = (file?: File) => {
    if (!file || coverReading.current || photosBusy) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) return setError('Choose a JPG, PNG, WebP, or GIF image.')
    if (file.size > 4 * 1024 * 1024) return setError('Image must be 4 MB or smaller.')
    const reader = new FileReader()
    const session = coverSession.current
    coverReading.current = true
    setCoverBusy(true)
    reader.onload = async () => {
      try {
        if (!mounted.current || session !== coverSession.current) return
        if (typeof reader.result !== 'string') { setError('Unable to read the selected image.'); return }
        const cropped = await cropImage(reader.result)
        if (!cropped || !mounted.current || session !== coverSession.current) return
        const problem = photoBudgetError(cropped, form.additionalImages)
        if (problem) { setError(problem); return }
        setForm((current) => ({ ...current, imageUrl: cropped }))
        setError('')
      } finally {
        coverReading.current = false
        if (mounted.current) setCoverBusy(false)
      }
    }
    reader.onerror = () => {
      coverReading.current = false
      if (mounted.current) { setCoverBusy(false); setError('Unable to read the selected image.') }
    }
    reader.readAsDataURL(file)
  }
  const onImageSelected = (event: ChangeEvent<HTMLInputElement>) => {
    useImageFile(event.target.files?.[0])
    event.target.value = ''
  }
  const onImageDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDraggingImage(false)
    useImageFile(event.dataTransfer.files[0])
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (savingRef.current || photosBusy || coverBusy || catalogAction.current) return
    const photoError = photoBudgetError(form.imageUrl, form.additionalImages)
    if (photoError) return setError(photoError)
    const price = Number(form.price)
    const stock = Number(form.stock)
    if (form.name.trim().length < 2) return setError('Enter a product name with at least 2 characters.')
    if (!Number.isFinite(price) || price < 0) return setError('Enter a valid non-negative price.')
    if (!Number.isInteger(stock) || stock < 0) return setError('Stock must be a whole number of zero or more.')
    if (form.imageUrl && !/^https?:\/\//i.test(form.imageUrl) && !/^data:image\/(jpeg|png|webp|gif);base64,/i.test(form.imageUrl)) return setError('Use a full image URL or upload a supported image file.')
    if (form.section === 'cards' && !form.game.trim()) return setError('Choose or enter the card game for this single.')
    const payload = { name: form.name.trim(), description: form.description.trim(), imageUrl: form.imageUrl.trim(), additionalImages: form.additionalImages, price, stock, category: form.category.trim() || (form.section === 'cards' ? 'Single' : 'General'), section: form.section === 'cards' ? 'singles' as const : 'merch' as const, game: form.section === 'cards' ? form.game.trim() : undefined, setName: form.section === 'cards' ? form.setName.trim() : undefined, rarity: form.section === 'cards' ? form.rarity.trim() : undefined, condition: form.section === 'cards' ? form.condition.trim() : undefined, cardNumber: form.section === 'cards' ? form.cardNumber.trim() : undefined, tags: [...new Set(form.tags.split(',').map((tag) => tag.trim()).filter(Boolean))], published: form.published }
    savingRef.current = true
    setIsSaving(true)
    setError('')
    try {
      if (!editingId) creationKey.current ??= crypto.randomUUID()
      if (editingId && editingSection === 'singles') await updateSingle(editingId, payload)
      else if (editingId) await updateMerchandise(editingId, payload)
      else if (form.section === 'cards') await addSingle(payload, creationKey.current ?? undefined)
      else await addMerchandise(payload, creationKey.current ?? undefined)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save listing.')
      return
    } finally {
      savingRef.current = false
      setIsSaving(false)
    }
    cancelEdit()
    setRevision((value) => value + 1)
  }

  return <div className="admin-page">
    {cropDialog}
    <header className="admin-page__head">
      <div><p className="eyebrow">Shop catalog</p><h1>Merchandise &amp; singles</h1><p>Manage cafe merchandise and sealed card products here. Individual cards go into the dedicated singles section.</p></div>
      <Link to="/merchandise" className="btn btn--ghost">View public shop ↗</Link>
    </header>

    <div className="merch-admin-layout">
      <form className="admin-panel merch-admin-form" onSubmit={submit} aria-busy={isSaving}>
        <div className="admin-panel__head"><div><p className="eyebrow">{editingId ? 'Edit listing' : 'New listing'}</p><h2>{editingId ? form.section === 'cards' ? 'Single details' : 'Product details' : form.section === 'cards' ? 'Add single' : 'Add merchandise'}</h2></div></div>
        <label className="field"><span className="field__label">Product name</span><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Decked Out Club Tee" /></label>
        <label className="field"><span className="field__label">Description</span><textarea rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What makes this item worth picking up?" /></label>
        <label className="field"><span className="field__label">Shop section</span><select value={form.section} disabled={Boolean(editingId) || coverBusy || photosBusy} onChange={(event) => setForm({ ...form, section: event.target.value as 'merch' | 'cards', game: '' })}><option value="merch">Merchandise (including sealed packs)</option><option value="cards">Singles</option></select></label>
        {form.section === 'cards' && <>
          <label className="field"><span className="field__label">Card game</span><input list="merch-card-games" value={form.game} onChange={(event) => setForm({ ...form, game: event.target.value })} placeholder="Riftbound, Pokémon, Magic…" /><datalist id="merch-card-games">{cardGames.map((game) => <option key={game} value={game} />)}</datalist><span className="field__hint">Choose an existing game or type a new one to add it to Singles.</span></label>
          <div className="field-row"><label className="field"><span className="field__label">Set / expansion</span><input value={form.setName} onChange={(event) => setForm({ ...form, setName: event.target.value })} placeholder="Set name" /></label><label className="field"><span className="field__label">Card number</span><input value={form.cardNumber} onChange={(event) => setForm({ ...form, cardNumber: event.target.value })} placeholder="Optional" /></label></div>
          <div className="field-row"><label className="field"><span className="field__label">Rarity</span><input value={form.rarity} onChange={(event) => setForm({ ...form, rarity: event.target.value })} placeholder="Rare, Holo, Mythic…" /></label><label className="field"><span className="field__label">Condition</span><input value={form.condition} onChange={(event) => setForm({ ...form, condition: event.target.value })} placeholder="Near Mint" /></label></div>
        </>}
        <div className="field merch-image-field">
          <span className="field__label">Product image</span>
          <div className="merch-image-mode" role="group" aria-label="Choose image source">
            <button type="button" className={imageMode === 'url' ? 'is-active' : ''} onClick={() => setImageMode('url')}>Image URL</button>
            <button type="button" className={imageMode === 'upload' ? 'is-active' : ''} onClick={() => setImageMode('upload')}>Upload image</button>
          </div>
          {imageMode === 'url' ? <input type="url" value={form.imageUrl.startsWith('data:image/') ? '' : form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} placeholder="https://…" /> : <>
            <input ref={imageInput} className="merch-image-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onImageSelected} />
            <div className={`merch-image-drop${isDraggingImage ? ' is-dragging' : ''}`} role="button" tabIndex={0} onClick={() => imageInput.current?.click()} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') imageInput.current?.click() }} onDragOver={(event) => { event.preventDefault(); setIsDraggingImage(true) }} onDragLeave={() => setIsDraggingImage(false)} onDrop={onImageDrop}>
              <strong>Drop an image here or browse files</strong><span>JPG, PNG, WebP, or GIF · up to 4 MB</span>
            </div>
          </>}
          <span className="field__hint">Uploaded images stay in the {form.section === 'cards' ? 'EMS singles catalog' : 'shared product record for EMS and POS'}. Leave blank to use the shop placeholder.</span>
        </div>
        {form.imageUrl && <>
          <button className="product-recrop-trigger" type="button" disabled={coverBusy || photosBusy} aria-label="Crop cover photo" aria-haspopup="dialog" onClick={() => void cropExistingCover()}>
            <img className="merch-admin-preview" src={form.imageUrl} alt="Product preview" />
            <span>Click to crop</span>
          </button>
          <button className="text-btn" type="button" disabled={coverBusy || photosBusy} onClick={() => setForm({ ...form, imageUrl: '' })}>Remove image</button>
        </>}
        {coverBusy && <p role="status">Preparing cover photo…</p>}
        <fieldset disabled={coverBusy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <legend className="sr-only">Product gallery</legend>
          <ProductPhotoEditor key={`${gallerySession}-${form.section}`} cropRatio={form.section === 'cards' ? 5 / 6 : 4 / 3} cover={form.imageUrl} photos={form.additionalImages} onBusyChange={setPhotosBusy} onChange={(additionalImages) => setForm((current) => ({ ...current, additionalImages }))} />
        </fieldset>
        <div className="field-row">
          <label className="field"><span className="field__label">Price (PHP)</span><input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="650" /></label>
          <label className="field"><span className="field__label">Stock quantity</span><input type="number" min="0" step="1" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} /></label>
        </div>
        <label className="field"><span className="field__label">{form.section === 'cards' ? 'Single category' : 'Merchandise category'}</span><input list="merch-categories" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder={form.section === 'cards' ? 'Single, Promo, Graded…' : 'Booster packs, accessories, apparel…'} /><datalist id="merch-categories">{categories.map((item) => <option key={item} value={item} />)}</datalist><span className="field__hint">Create a category or reuse one already in the catalog.</span></label>
        <label className="field"><span className="field__label">Tags</span><input value={form.tags} onChange={(event) => setForm({ ...form, tags: event.target.value })} placeholder="TCG, Club Gear, New" /><span className="field__hint">Separate tags with commas. New tags are added as you use them.</span></label>
        <label className="merch-publish-toggle"><input type="checkbox" checked={form.published} onChange={(event) => setForm({ ...form, published: event.target.checked })} /><span><strong>Show in public shop</strong><small>Unpublished items stay in this admin catalog.</small></span></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="admin-form__actions"><button className="btn btn--primary" type="submit" disabled={isSaving || photosBusy || coverBusy || catalogBusy || catalogLoading}>{isSaving ? 'Saving listing…' : editingId ? 'Save changes' : 'Create listing'}</button>{editingId && <button className="btn btn--ghost" type="button" disabled={isSaving} onClick={cancelEdit}>Cancel</button>}</div>
      </form>

      <section className="admin-panel merch-admin-list">
        <div className="admin-panel__head"><div><p className="eyebrow">EMS catalog</p><h2>{catalog.total} of {catalog.allTotal} listings</h2></div></div>
        <div className="merch-catalog-controls">
          <label className="field merch-catalog-controls__search"><span className="field__label">Search catalog</span><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Name, tag, card number, or set" /></label>
          <label className="field"><span className="field__label">Section</span><select value={sectionFilter} onChange={(event) => { setSectionFilter(event.target.value); setPage(1) }}><option value="all">All sections</option><option value="merch">Merchandise</option><option value="singles">Singles</option></select></label>
          <label className="field"><span className="field__label">Status</span><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }}><option value="all">All statuses</option><option value="published">Published</option><option value="unpublished">Unpublished</option></select></label>
          <label className="field"><span className="field__label">Category</span><select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1) }}><option value="all">All categories</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
          <label className="field"><span className="field__label">Stock</span><select value={stockFilter} onChange={(event) => { setStockFilter(event.target.value); setPage(1) }}><option value="all">All stock levels</option><option value="in-stock">In stock</option><option value="sold-out">Sold out</option></select></label>
          {hasFilters && <button type="button" className="text-btn" onClick={resetFilters}>Clear filters</button>}
        </div>
        {catalogError && <p className="form-error" role="alert">{catalogError} <button type="button" onClick={() => setRevision((value) => value + 1)}>Retry</button></p>}
        {catalogLoading && <p role="status">Loading catalog...</p>}
        {catalogFeedback && <p className="merch-catalog-feedback" role="status">{catalogFeedback}</p>}
        {!catalogLoading && !catalogError && (catalog.total ? <div className="merch-admin-items">{visibleListings.map((item) => <article key={`${item.section}-${item.id}`} className="merch-admin-item">
          {item.imageUrl ? <img src={productThumbnail(item.imageUrl)} onError={(event) => { if (!event.currentTarget.dataset.fallback) { event.currentTarget.dataset.fallback = 'true'; event.currentTarget.src = item.imageUrl } }} alt="" loading="lazy" decoding="async" width={64} height={64} /> : <div className="merch-admin-item__placeholder">DO</div>}
          <div className="merch-admin-item__details"><strong>{item.name}</strong><span>{item.section === 'singles' ? `Single · ${item.game} · ${item.setName ?? ''} · ` : 'Merchandise · '}{item.category} · {item.stock} in stock · {formatCurrency(item.price)}</span><div className="merch-tags">{item.tags.map((tag) => <small key={tag}>{tag}</small>)}</div></div>
          <div className="merch-admin-item__actions">
            <span className={`status ${item.published ? 'status--upcoming' : 'status--draft'}`}>{item.published ? 'Published' : 'Unpublished'}</span>
            <button className="text-btn" type="button" disabled={catalogBusy} onClick={() => startEdit(item)}>Edit</button>
            <button className="text-btn" type="button" disabled={catalogBusy} onClick={() => void changeListing(item, 'publish')}>{item.published ? 'Unpublish' : 'Publish'}</button>
            {emsRole === 'admin' && <button className="text-btn merch-catalog-delete" type="button" disabled={catalogBusy} onClick={() => void changeListing(item, 'delete')}>Delete</button>}
          </div>
        </article>)}</div> : <div className="admin-empty"><strong>{catalog.allTotal ? 'No listings match your filters.' : 'No listings yet.'}</strong><span>{catalog.allTotal ? 'Try another search or clear the filters.' : 'Add a listing using the form.'}</span></div>)}
        <nav className="merch-catalog-pagination" aria-label="Catalog pagination">
          <label className="field"><span className="field__label">Items per page</span>
            <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1) }}>
              {[10, 20, 50].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <p role="status" aria-live="polite">{catalog.total ? `Showing ${pageStart + 1}-${pageStart + visibleListings.length} of ${catalog.total}` : 'No listings to display'}</p>
          <div className="merch-catalog-pagination__actions">
            <button type="button" className="btn btn--ghost btn--small" disabled={currentPage === 1 || catalogBusy || catalogLoading} onClick={() => setPage(currentPage - 1)}>Previous</button>
            <span>Page {currentPage} of {pageCount}</span>
            <button type="button" className="btn btn--ghost btn--small" disabled={currentPage === pageCount || catalogBusy || catalogLoading} onClick={() => setPage(currentPage + 1)}>Next</button>
          </div>
        </nav>
      </section>
    </div>
  </div>
}
