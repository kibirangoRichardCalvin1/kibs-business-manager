import './styles/Purchases.css'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'

type Product = {
  id: string
  name: string
  quantity: number
  buying_price: number
}

type DraftItem = {
  product_id: string
  product_name: string
  category: string
  selling_price: number
  quantity: number
  unit_cost: number
  subtotal: number
}

type Purchase = {
  id: string
  supplier_name: string | null
  invoice_number: string | null
  purchase_date: string
  total_amount: number
  created_at: string
}

type PurchasesProps = {
  businessId: string
  currency: string
  onPurchaseComplete: () => void
}

function todayDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function Purchases({
  businessId,
  currency,
  onPurchaseComplete,
}: PurchasesProps) {
  const [products, setProducts] = useState<Product[]>([])
  const [history, setHistory] = useState<Purchase[]>([])

  const [supplier, setSupplier] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(todayDate())
  const [notes, setNotes] = useState('')

  const [productMode, setProductMode] = useState<'existing' | 'new'>('existing')

  const [selectedProduct, setSelectedProduct] = useState('')
  const [newProductName, setNewProductName] = useState('')
  const [newProductCategory, setNewProductCategory] = useState('')
  const [sellingPrice, setSellingPrice] = useState('')

  const [quantity, setQuantity] = useState('')
  const [unitCost, setUnitCost] = useState('')

  const [items, setItems] = useState<DraftItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const totalAmount = useMemo(
    () => items.reduce((sum, item) => sum + item.subtotal, 0),
    [items]
  )

  const formatMoney = (amount: number) =>
    `${currency} ${amount.toLocaleString()}`

  const loadData = async () => {
    setLoading(true)
    setError('')

    try {
      const [productsResult, purchasesResult] = await Promise.all([
        supabase
          .from('products')
          .select('id, name, quantity, buying_price')
          .eq('business_id', businessId)
          .order('name'),

        supabase
          .from('purchases')
          .select(
            'id, supplier_name, invoice_number, purchase_date, total_amount, created_at'
          )
          .eq('business_id', businessId)
          .order('created_at', { ascending: false })
          .limit(30),
      ])

      if (productsResult.error) throw productsResult.error
      if (purchasesResult.error) throw purchasesResult.error

      setProducts(productsResult.data || [])
      setHistory(purchasesResult.data || [])
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load purchases.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [businessId])

  const resetProductFields = () => {
    setSelectedProduct('')
    setNewProductName('')
    setNewProductCategory('')
    setSellingPrice('')
    setQuantity('')
    setUnitCost('')
  }

  const addItem = () => {
    setError('')
    setSuccess('')

    const qty = Number(quantity)
    const cost = Number(unitCost)

    if (!quantity || !Number.isFinite(qty) || qty <= 0) {
      setError('Enter a quantity greater than zero.')
      return
    }

    if (unitCost === '' || !Number.isFinite(cost) || cost < 0) {
      setError('Enter a valid buying price.')
      return
    }

    let newItem: DraftItem

    if (productMode === 'existing') {
      const product = products.find((p) => p.id === selectedProduct)

      if (!product) {
        setError('Please select an existing product.')
        return
      }

      newItem = {
        product_id: product.id,
        product_name: product.name,
        category: '',
        selling_price: 0,
        quantity: qty,
        unit_cost: cost,
        subtotal: qty * cost,
      }
    } else {
      const name = newProductName.trim()
      const price = Number(sellingPrice)

      if (!name) {
        setError('Enter the new product name.')
        return
      }

      if (
        sellingPrice === '' ||
        !Number.isFinite(price) ||
        price < 0
      ) {
        setError('Enter a valid selling price.')
        return
      }

      const duplicate = products.some(
        (product) => product.name.toLowerCase() === name.toLowerCase()
      )

      const duplicateDraft = items.some(
        (item) => item.product_name.toLowerCase() === name.toLowerCase()
      )

      if (duplicate || duplicateDraft) {
        setError(
          'This product already exists. Select it under Existing Product instead.'
        )
        return
      }

      newItem = {
        product_id: '',
        product_name: name,
        category: newProductCategory.trim(),
        selling_price: price,
        quantity: qty,
        unit_cost: cost,
        subtotal: qty * cost,
      }
    }

    setItems((previous) => [...previous, newItem])
    resetProductFields()
  }

  const removeItem = (index: number) => {
    setItems((previous) => previous.filter((_, i) => i !== index))
  }

  const recordPurchase = async () => {
    setError('')
    setSuccess('')

    if (items.length === 0) {
      setError('Add at least one product to this purchase.')
      return
    }

    if (!purchaseDate) {
      setError('Please select the purchase date.')
      return
    }

    setSaving(true)

    try {
      const purchaseItems = items.map((item) => {
        if (item.product_id) {
          return {
            product_id: item.product_id,
            quantity: item.quantity,
            unit_cost: item.unit_cost,
          }
        }

        return {
          product_id: null,
          product_name: item.product_name,
          category: item.category,
          selling_price: item.selling_price,
          quantity: item.quantity,
          unit_cost: item.unit_cost,
        }
      })

      const { error: purchaseError } = await supabase.rpc(
        'record_purchase',
        {
          p_business_id: businessId,
          p_supplier_name: supplier,
          p_invoice_number: invoiceNumber,
          p_purchase_date: purchaseDate,
          p_notes: notes,
          p_items: purchaseItems,
        }
      )

      if (purchaseError) throw purchaseError

      setSuccess('Purchase recorded and inventory updated successfully.')

      setSupplier('')
      setInvoiceNumber('')
      setPurchaseDate(todayDate())
      setNotes('')
      setItems([])
      resetProductFields()
      setProductMode('existing')

      await loadData()
      onPurchaseComplete()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not record purchase.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="purchases-page">
      <div className="purchases-heading">
        <div>
          <h2>Purchases</h2>
          <p>Register products and record goods received from suppliers.</p>
        </div>
        <span className="purchase-tag">Stock Management</span>
      </div>

      {error && <div className="purchase-message error">{error}</div>}
      {success && <div className="purchase-message success">{success}</div>}

      <section className="purchase-panel">
        <div className="purchase-section-heading">
          <h3>Purchase Details</h3>
          <span>Step 1</span>
        </div>

        <div className="purchase-details-grid">
          <label>
            Supplier Name
            <input
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Enter supplier name"
            />
          </label>

          <label>
            Invoice Number
            <input
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="Optional invoice number"
            />
          </label>

          <label>
            Purchase Date
            <input
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
            />
          </label>

          <label className="purchase-notes-field">
            Notes
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
            />
          </label>
        </div>
      </section>

      <section className="purchase-panel">
        <div className="purchase-section-heading">
          <h3>Add Products</h3>
          <span>Step 2</span>
        </div>

        <div className="purchase-product-grid">
          <label>
            Product Type
            <select
              value={productMode}
              onChange={(e) => {
                setProductMode(e.target.value as 'existing' | 'new')
                resetProductFields()
                setError('')
              }}
            >
              <option value="existing">Existing Product</option>
              <option value="new">Add New Product</option>
            </select>
          </label>

          {productMode === 'existing' ? (
            <label>
              Select Product
              <select
                value={selectedProduct}
                onChange={(e) => {
                  const id = e.target.value
                  setSelectedProduct(id)

                  const product = products.find((p) => p.id === id)

                  setUnitCost(
                    product ? String(product.buying_price ?? '') : ''
                  )
                }}
              >
                <option value="">Select a product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} (Stock: {product.quantity})
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <label>
                Product Name
                <input
                  value={newProductName}
                  onChange={(e) => setNewProductName(e.target.value)}
                  placeholder="Enter product name"
                />
              </label>

              <label>
                Category
                <input
                  value={newProductCategory}
                  onChange={(e) => setNewProductCategory(e.target.value)}
                  placeholder="e.g. Drinks, Food, Stationery"
                />
              </label>

              <label>
                Selling Price per Unit
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  placeholder="Selling price"
                />
              </label>
            </>
          )}

          <label>
            Quantity Received
            <input
              type="number"
              min="0.01"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Quantity bought"
            />
          </label>

          <label>
            Buying Price per Unit
            <input
              type="number"
              min="0"
              step="any"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              placeholder="Unit cost"
            />
          </label>

          <button
            type="button"
            className="purchase-add-button"
            onClick={addItem}
          >
            + Add Product to Purchase
          </button>
        </div>

        <div className="purchase-table-wrap">
          <table className="purchase-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Quantity</th>
                <th>Unit Cost</th>
                <th>Subtotal</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="purchase-empty">
                    No products added yet.
                  </td>
                </tr>
              ) : (
                items.map((item, index) => (
                  <tr key={`${item.product_id || item.product_name}-${index}`}>
                    <td>
                      {item.product_name}
                      {!item.product_id && (
                        <small> (New product)</small>
                      )}
                    </td>
                    <td>{item.category || '—'}</td>
                    <td>{item.quantity.toLocaleString()}</td>
                    <td>{formatMoney(item.unit_cost)}</td>
                    <td>{formatMoney(item.subtotal)}</td>
                    <td>
                      <button
                        type="button"
                        className="purchase-remove-button"
                        onClick={() => removeItem(index)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="purchase-total-row">
          <span>Total Purchase Cost</span>
          <strong>{formatMoney(totalAmount)}</strong>
        </div>

        <button
          type="button"
          className="purchase-save-button"
          onClick={recordPurchase}
          disabled={saving || items.length === 0}
        >
          {saving ? 'Saving Purchase...' : 'Record Purchase'}
        </button>
      </section>

      <section className="purchase-panel">
        <div className="purchase-section-heading">
          <h3>Recent Purchases</h3>
          <span>Latest 30 records</span>
        </div>

        {loading ? (
          <p className="purchase-empty">Loading purchase history...</p>
        ) : history.length === 0 ? (
          <p className="purchase-empty">No purchases have been recorded.</p>
        ) : (
          <div className="purchase-table-wrap">
            <table className="purchase-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Supplier</th>
                  <th>Invoice</th>
                  <th>Total</th>
                </tr>
              </thead>

              <tbody>
                {history.map((purchase) => (
                  <tr key={purchase.id}>
                    <td>{purchase.purchase_date}</td>
                    <td>{purchase.supplier_name || 'Not specified'}</td>
                    <td>{purchase.invoice_number || '—'}</td>
                    <td>
                      {formatMoney(Number(purchase.total_amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default Purchases
