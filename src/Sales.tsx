import './styles/Sales.css'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

type Product = {
  id: string
  name: string
  quantity: number
  selling_price: number
}

type Sale = {
  id: string
  total_amount: number
  sale_date: string
  sale_items: {
    product_name: string
    quantity: number
    unit_price: number
    subtotal: number
    cost_of_goods_sold: number
  }[]
}

type SalesProps = {
  businessId: string
  currency: string
  onSaleComplete: () => void
}

function Sales({
  businessId,
  currency,
  onSaleComplete,
}: SalesProps) {
  const [products, setProducts] = useState<Product[]>([])
  const [sales, setSales] = useState<Sale[]>([])

  const [selectedProduct, setSelectedProduct] = useState('')
  const [quantity, setQuantity] = useState('')
  const [price, setPrice] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const formatMoney = (amount: number) =>
    `${currency} ${amount.toLocaleString()}`

  const loadData = async () => {
    setLoading(true)
    setError('')

    try {
      const [productsResult, salesResult] = await Promise.all([
        supabase
          .from('products')
          .select('id, name, quantity, selling_price')
          .eq('business_id', businessId)
          .order('name'),

        supabase
          .from('sales')
          .select(`
            id,
            total_amount,
            sale_date,
            sale_items (
              product_name,
              quantity,
              unit_price,
              subtotal,
              cost_of_goods_sold
            )
          `)
          .eq('business_id', businessId)
          .order('sale_date', { ascending: false })
          .limit(100),
      ])

      if (productsResult.error) throw productsResult.error
      if (salesResult.error) throw salesResult.error

      setProducts(productsResult.data || [])
      setSales((salesResult.data || []) as Sale[])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load sales information.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [businessId])

  const handleProductChange = (productId: string) => {
    setSelectedProduct(productId)

    const product = products.find((item) => item.id === productId)

    setPrice(
      product ? String(product.selling_price || '') : ''
    )
  }

  const selectedProductDetails = products.find(
    (product) => product.id === selectedProduct
  )

  const recordSale = async () => {
    setError('')
    setSuccess('')

    if (!selectedProduct || !quantity || !price) {
      setError('Please select a product, quantity and selling price.')
      return
    }

    const qty = Number(quantity)
    const unitPrice = Number(price)

    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Enter a valid quantity greater than zero.')
      return
    }

    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      setError('Enter a valid selling price greater than zero.')
      return
    }

    if (
      selectedProductDetails &&
      qty > Number(selectedProductDetails.quantity)
    ) {
      setError(
        `Insufficient stock. Available quantity: ${selectedProductDetails.quantity}`
      )
      return
    }

    setSaving(true)

    try {
      const { error: saleError } = await supabase.rpc('record_sale', {
        p_business_id: businessId,
        p_product_id: selectedProduct,
        p_quantity: qty,
        p_unit_price: unitPrice,
      })

      if (saleError) throw saleError

      setSuccess('Sale recorded successfully.')

      setSelectedProduct('')
      setQuantity('')
      setPrice('')

      await loadData()
      onSaleComplete()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not record this sale.'
      )
    } finally {
      setSaving(false)
    }
  }

  const totalSales = sales.reduce(
    (total, sale) => total + Number(sale.total_amount || 0),
    0
  )

  const totalCost = sales.reduce(
    (total, sale) =>
      total +
      (sale.sale_items || []).reduce(
        (sum, item) =>
          sum + Number(item.cost_of_goods_sold || 0),
        0
      ),
    0
  )

  const totalProfit = totalSales - totalCost

  if (loading) {
    return <p>Loading sales information...</p>
  }

  return (
    <div className="sales-container">
      <div className="sales-header">
        <h2>Sales Management</h2>
        <p>Record sales and monitor your business revenue.</p>
      </div>

      <section className="sales-summary">
        <div>
          <p>Total Sales Recorded</p>
          <h3>{formatMoney(totalSales)}</h3>
        </div>

        <div>
          <p>Cost of Goods Sold</p>
          <h3>{formatMoney(totalCost)}</h3>
        </div>

        <div>
          <p>Gross Profit</p>
          <h3>{formatMoney(totalProfit)}</h3>
        </div>
      </section>

      <section className="sales-form-card">
        <h3>Record a Sale</h3>

        <div className="sales-form">
          <label>
            Select Product

            <select
              value={selectedProduct}
              onChange={(e) => handleProductChange(e.target.value)}
            >
              <option value="">Choose a product</option>

              {products.map((product) => (
                <option
                  key={product.id}
                  value={product.id}
                  disabled={Number(product.quantity) <= 0}
                >
                  {product.name} — Stock: {product.quantity}
                </option>
              ))}
            </select>
          </label>

          {selectedProductDetails && (
            <div className="available-stock">
              Available Stock:{' '}
              <strong>{selectedProductDetails.quantity}</strong>
            </div>
          )}

          <label>
            Quantity Sold

            <input
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Enter quantity"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </label>

          <label>
            Actual Selling Price Per Item ({currency})

            <input
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Enter selling price"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>

          {quantity && price && Number(quantity) > 0 && Number(price) > 0 && (
            <div className="sale-preview">
              <span>Sale Total</span>
              <strong>
                {formatMoney(Number(quantity) * Number(price))}
              </strong>
            </div>
          )}

          <button onClick={recordSale} disabled={saving}>
            {saving ? 'Recording Sale...' : 'Record Sale'}
          </button>
        </div>
      </section>

      {error && <p className="sales-error">{error}</p>}
      {success && <p className="sales-success">{success}</p>}

      <section className="sales-history">
        <h3>Sales History</h3>

        {sales.length === 0 ? (
          <p>No sales recorded yet.</p>
        ) : (
          <div className="sales-table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Quantity</th>
                  <th>Unit Price</th>
                  <th>Total</th>
                  <th>Cost</th>
                  <th>Profit</th>
                </tr>
              </thead>

              <tbody>
                {sales.flatMap((sale) =>
                  (sale.sale_items || []).map((item, index) => {
                    const cost = Number(item.cost_of_goods_sold || 0)
                    const profit = Number(item.subtotal || 0) - cost

                    return (
                      <tr key={`${sale.id}-${index}`}>
                        <td>
                          {new Date(sale.sale_date).toLocaleDateString()}
                        </td>
                        <td>{item.product_name}</td>
                        <td>{item.quantity}</td>
                        <td>{formatMoney(Number(item.unit_price))}</td>
                        <td>{formatMoney(Number(item.subtotal))}</td>
                        <td>{formatMoney(cost)}</td>
                        <td>{formatMoney(profit)}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default Sales
