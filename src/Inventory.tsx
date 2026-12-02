import './styles/Inventory.css'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'

type Product = {
  id: string
  business_id: string
  name: string
  category: string | null
  quantity: number
  buying_price: number
  selling_price: number
  created_at: string
}

type Movement = {
  id: string
  product_id: string
  movement_type: 'addition' | 'reduction'
  quantity: number
  notes: string | null
  movement_date: string
}

type StockBatch = {
  id: number
  product_id: string
  remaining_quantity: number
  unit_cost: number
}

type InventoryProps = {
  businessId: string
  currency: string
  onInventoryChange: () => void
}

function Inventory({
  businessId,
  currency,
  onInventoryChange,
}: InventoryProps) {
  const [products, setProducts] = useState<Product[]>([])
  const [movements, setMovements] = useState<Movement[]>([])
  const [batches, setBatches] = useState<StockBatch[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [historySearch, setHistorySearch] = useState('')
  const [showHistory, setShowHistory] = useState(false)

  const [adjustmentProduct, setAdjustmentProduct] = useState('')
  const [adjustmentQuantity, setAdjustmentQuantity] = useState('')
  const [adjustmentNotes, setAdjustmentNotes] = useState('')

  const loadInventory = async () => {
    setLoading(true)
    setError('')

    try {
      const { data: productData, error: productError } = await supabase
        .from('products')
        .select('*')
        .eq('business_id', businessId)
        .order('created_at', { ascending: false })

      if (productError) throw productError

      const loadedProducts = (productData || []) as Product[]
      const productIds = loadedProducts.map((product) => product.id)

      let loadedMovements: Movement[] = []
      let loadedBatches: StockBatch[] = []

      if (productIds.length > 0) {
        const [movementResult, batchResult] = await Promise.all([
          supabase
            .from('stock_movements')
            .select('*')
            .in('product_id', productIds)
            .order('movement_date', { ascending: false })
            .limit(200),

          supabase
            .from('product_stock_batches')
            .select('id, product_id, remaining_quantity, unit_cost')
            .in('product_id', productIds),
        ])

        if (movementResult.error) throw movementResult.error
        if (batchResult.error) throw batchResult.error

        loadedMovements = (movementResult.data || []) as Movement[]
        loadedBatches = (batchResult.data || []) as StockBatch[]
      }

      setProducts(loadedProducts)
      setMovements(loadedMovements)
      setBatches(loadedBatches)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load inventory.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadInventory()
  }, [businessId])

  const recordReduction = async () => {
    setError('')
    setSuccess('')

    const qty = Number(adjustmentQuantity)

    if (!adjustmentProduct || !adjustmentQuantity) {
      setError('Select a product and enter a quantity.')
      return
    }

    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Enter a valid quantity greater than zero.')
      return
    }

    const product = products.find(
      (item) => item.id === adjustmentProduct
    )

    if (!product) {
      setError('Selected product could not be found.')
      return
    }

    if (qty > Number(product.quantity)) {
      setError(
        `Only ${product.quantity} units are currently available.`
      )
      return
    }

    if (!adjustmentNotes.trim()) {
      setError('Please explain why this stock is being deducted.')
      return
    }

    setSaving(true)

    try {
      const { error } = await supabase.rpc(
        'record_stock_adjustment',
        {
          p_business_id: businessId,
          p_product_id: product.id,
          p_movement_type: 'reduction',
          p_quantity: qty,
          p_unit_cost: null,
          p_notes: adjustmentNotes.trim(),
        }
      )

      if (error) throw error

      setAdjustmentProduct('')
      setAdjustmentQuantity('')
      setAdjustmentNotes('')

      setSuccess('Stock deduction recorded successfully.')

      await loadInventory()
      onInventoryChange()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not record stock deduction.'
      )
    } finally {
      setSaving(false)
    }
  }

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) return products

    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(term) ||
        (product.category || '').toLowerCase().includes(term)
    )
  }, [products, search])

  const stockValues = useMemo(() => {
    const values = new Map<string, number>()

    for (const batch of batches) {
      const value =
        Number(batch.remaining_quantity) * Number(batch.unit_cost)

      values.set(
        batch.product_id,
        (values.get(batch.product_id) || 0) + value
      )
    }

    return values
  }, [batches])

  const totalStockValue = products.reduce(
    (sum, product) => sum + (stockValues.get(product.id) || 0),
    0
  )

  const totalStockUnits = products.reduce(
    (sum, product) => sum + Number(product.quantity),
    0
  )

  const lowStockCount = products.filter(
    (product) => Number(product.quantity) <= 5
  ).length

  const getProductName = (productId: string) =>
    products.find((product) => product.id === productId)?.name ||
    'Unknown product'

  const formatMoney = (amount: number) =>
    `${currency} ${amount.toLocaleString()}`

  const getMovementSource = (movement: Movement) => {
    const notes = (movement.notes || '').toLowerCase()

    if (notes.includes('opening stock')) return 'Opening Stock'
    if (notes.includes('purchase')) return 'Purchase'
    if (notes.includes('sale')) return 'Sale'

    return movement.movement_type === 'addition'
      ? 'Stock Addition'
      : 'Stock Deduction'
  }

  const filteredMovements = useMemo(() => {
    const term = historySearch.trim().toLowerCase()

    if (!term) return movements

    return movements.filter((movement) => {
      const productName = getProductName(movement.product_id).toLowerCase()
      const source = getMovementSource(movement).toLowerCase()
      const notes = (movement.notes || '').toLowerCase()

      return (
        productName.includes(term) ||
        source.includes(term) ||
        notes.includes(term) ||
        movement.movement_type.includes(term)
      )
    })
  }, [movements, historySearch, products])

  if (loading) {
    return <div className="inventory-loading">Loading inventory...</div>
  }

  return (
    <div className="inventory-page">
      <div className="inventory-heading">
        <div>
          <h2>Inventory Management</h2>
          <p>Monitor available stock and record stock deductions.</p>
        </div>
      </div>

      {error && <div className="inventory-message error">{error}</div>}

      {success && (
        <div className="inventory-message success">{success}</div>
      )}

      <section className="inventory-summary">
        <div className="inventory-summary-card">
          <span>Total Products</span>
          <strong>{products.length.toLocaleString()}</strong>
        </div>

        <div className="inventory-summary-card">
          <span>Total Stock Units</span>
          <strong>{totalStockUnits.toLocaleString()}</strong>
        </div>

        <div className="inventory-summary-card">
          <span>Stock Value (Batch Cost)</span>
          <strong>{formatMoney(totalStockValue)}</strong>
        </div>

        <div className="inventory-summary-card warning">
          <span>Low Stock Products</span>
          <strong>{lowStockCount.toLocaleString()}</strong>
        </div>
      </section>

      <section className="inventory-panel">
        <h3>Record Stock Deduction</h3>
        <p className="inventory-description">
          Use this for damaged, lost or manually corrected stock.
          Normal sales are deducted automatically in the Sales module.
        </p>

        <div className="inventory-form">
          <label>
            Select Product
            <select
              value={adjustmentProduct}
              onChange={(e) => setAdjustmentProduct(e.target.value)}
              disabled={saving}
            >
              <option value="">Choose a product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} — {product.quantity} available
                </option>
              ))}
            </select>
          </label>

          <label>
            Quantity to Deduct
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={adjustmentQuantity}
              onChange={(e) => setAdjustmentQuantity(e.target.value)}
              placeholder="Enter quantity"
              disabled={saving}
            />
          </label>

          <label>
            Reason for Deduction
            <input
              value={adjustmentNotes}
              onChange={(e) => setAdjustmentNotes(e.target.value)}
              placeholder="e.g. Damaged goods"
              disabled={saving}
            />
          </label>
        </div>

        <div className="inventory-actions">
          <button onClick={recordReduction} disabled={saving}>
            {saving ? 'Recording...' : 'Record Deduction'}
          </button>
        </div>
      </section>

      <section className="inventory-panel">
        <div className="inventory-table-heading">
          <h3>Available Stock</h3>

          <input
            className="inventory-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
          />
        </div>

        <div className="inventory-table-wrap">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Available Quantity</th>
                <th>Buying Price</th>
                <th>Selling Price</th>
                <th>Stock Value</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="inventory-empty">
                    No products found.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const quantity = Number(product.quantity)

                  return (
                    <tr key={product.id}>
                      <td>{product.name}</td>
                      <td>{product.category || '-'}</td>
                      <td>{quantity.toLocaleString()}</td>
                      <td>
                        {formatMoney(Number(product.buying_price))}
                      </td>
                      <td>
                        {formatMoney(Number(product.selling_price))}
                      </td>
                      <td>
                        {formatMoney(stockValues.get(product.id) || 0)}
                      </td>
                      <td>
                        <span
                          className={
                            quantity <= 5
                              ? 'stock-status low'
                              : 'stock-status available'
                          }
                        >
                          {quantity <= 5 ? 'Low Stock' : 'Available'}
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="inventory-panel">
        <div className="inventory-table-heading">
          <div>
            <h3>Stock Movement History</h3>
            <p className="inventory-description">
              Showing up to 200 recent movements for this business.
            </p>
          </div>

          <button
            className="secondary-button"
            onClick={() => setShowHistory(!showHistory)}
          >
            {showHistory ? 'Hide History' : 'View History'}
          </button>
        </div>

        {showHistory && (
          <>
            <input
              className="inventory-search"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search by product, movement or notes..."
            />

            <div className="inventory-table-wrap">
              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>Date and Time</th>
                    <th>Product</th>
                    <th>Source</th>
                    <th>Movement</th>
                    <th>Quantity</th>
                    <th>Reference / Notes</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredMovements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="inventory-empty">
                        No matching stock movements found.
                      </td>
                    </tr>
                  ) : (
                    filteredMovements.map((movement) => (
                      <tr key={movement.id}>
                        <td>
                          {new Date(
                            movement.movement_date
                          ).toLocaleString()}
                        </td>

                        <td>
                          {getProductName(movement.product_id)}
                        </td>

                        <td>{getMovementSource(movement)}</td>

                        <td>
                          <span
                            className={
                              movement.movement_type === 'addition'
                                ? 'stock-status available'
                                : 'stock-status low'
                            }
                          >
                            {movement.movement_type === 'addition'
                              ? 'Addition'
                              : 'Deduction'}
                          </span>
                        </td>

                        <td>
                          {Number(movement.quantity).toLocaleString()}
                        </td>

                        <td>{movement.notes || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

export default Inventory
