import './styles/Reports.css'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

type ReportProps = {
  businessId: string
  currency: string
}

type Sale = {
  id: string
  total_amount: number
  sale_date: string
}

type SaleItem = {
  sale_id: string
  product_name: string
  quantity: number
  unit_price: number
  subtotal: number
  cost_of_goods_sold: number
}

type SoldProduct = {
  product_name: string
  quantity: number
  revenue: number
}

type Expense = {
  amount: number
  category: string | null
  description: string | null
  expense_date: string
}

type Purchase = {
  total_amount: number
  purchase_date: string
}

type Debt = {
  id: string
  amount: number
  due_date: string | null
}

type DebtPayment = {
  debt_id: string
  amount: number
}

type StockBatch = {
  remaining_quantity: number
  unit_cost: number
}

type ExpenseCategory = {
  category: string
  amount: number
}

type Period = 'all' | 'today' | 'week' | 'month' | 'year'

function Reports({ businessId, currency }: ReportProps) {
  const [sales, setSales] = useState<Sale[]>([])
  const [saleItems, setSaleItems] = useState<SaleItem[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [debts, setDebts] = useState<Debt[]>([])
  const [payments, setPayments] = useState<DebtPayment[]>([])
  const [stockBatches, setStockBatches] = useState<StockBatch[]>([])

  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [period, setPeriod] = useState<Period>('all')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const formatMoney = (value: number) =>
    `${currency} ${value.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`

  

  // Set date ranges for common reporting periods
  const setReportingPeriod = (selected: Period) => {
    setPeriod(selected)

    const today = new Date()
    const todayString = getDateString(today)

    if (selected === 'all') {
      setStartDate('')
      setEndDate('')
      return
    }

    if (selected === 'today') {
      setStartDate(todayString)
      setEndDate(todayString)
      return
    }

    if (selected === 'week') {
      const day = today.getDay()
      const offset = day === 0 ? 6 : day - 1
      const monday = new Date(today)
      monday.setDate(today.getDate() - offset)

      setStartDate(getDateString(monday))
      setEndDate(todayString)
      return
    }

    if (selected === 'month') {
      const firstDay = new Date(
        today.getFullYear(),
        today.getMonth(),
        1
      )

      setStartDate(getDateString(firstDay))
      setEndDate(todayString)
      return
    }

    if (selected === 'year') {
      const firstDay = new Date(today.getFullYear(), 0, 1)

      setStartDate(getDateString(firstDay))
      setEndDate(todayString)
    }
  }

  function getDateString(date: Date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
  }

  // Convert timestamps to the user's local calendar date before comparing
  // them with the date inputs (which use YYYY-MM-DD).
  const getTransactionDateString = (value: string) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return value
    }

    const parsedDate = new Date(value)

    if (Number.isNaN(parsedDate.getTime())) {
      return value.slice(0, 10)
    }

    return getDateString(parsedDate)
  }

  // Load report information securely within this business
  const loadReports = async () => {
    if (!businessId) return

    setLoading(true)
    setError('')

    try {
      // First retrieve business-owned records
      const [
        salesResult,
        expensesResult,
        purchasesResult,
        debtsResult,
        productsResult,
      ] = await Promise.all([
        supabase
          .from('sales')
          .select('id, total_amount, sale_date')
          .eq('business_id', businessId)
          .order('sale_date', { ascending: false }),

        supabase
          .from('expenses')
          .select('amount, category, description, expense_date')
          .eq('business_id', businessId)
          .order('expense_date', { ascending: false }),

        supabase
          .from('purchases')
          .select('total_amount, purchase_date')
          .eq('business_id', businessId)
          .order('purchase_date', { ascending: false }),

        supabase
          .from('debts')
          .select('id, amount, due_date')
          .eq('business_id', businessId),

        supabase
          .from('products')
          .select('id')
          .eq('business_id', businessId),
      ])

      if (salesResult.error) throw salesResult.error
      if (expensesResult.error) throw expensesResult.error
      if (purchasesResult.error) throw purchasesResult.error
      if (debtsResult.error) throw debtsResult.error
      if (productsResult.error) throw productsResult.error

      const loadedSales = (salesResult.data || []) as Sale[]
      const loadedExpenses = (expensesResult.data || []) as Expense[]
      const loadedPurchases = (purchasesResult.data || []) as Purchase[]
      const loadedDebts = (debtsResult.data || []) as Debt[]

      const saleIds = loadedSales.map((sale) => sale.id)
      const debtIds = loadedDebts.map((debt) => debt.id)
      const productIds = (productsResult.data || []).map(
        (product) => product.id
      )

      // Retrieve sale items only for this business's sales
      let loadedSaleItems: SaleItem[] = []

      if (saleIds.length > 0) {
        const { data, error } = await supabase
          .from('sale_items')
          .select(
            'sale_id, product_name, quantity, unit_price, subtotal, cost_of_goods_sold'
          )
          .in('sale_id', saleIds)

        if (error) throw error

        loadedSaleItems = (data || []) as SaleItem[]
      }

      // Retrieve payments only for this business's debts
      let loadedPayments: DebtPayment[] = []

      if (debtIds.length > 0) {
        const { data, error } = await supabase
          .from('debt_payments')
          .select('debt_id, amount')
          .in('debt_id', debtIds)

        if (error) throw error

        loadedPayments = (data || []) as DebtPayment[]
      }

      // Retrieve stock batches only for this business's products
      let loadedStockBatches: StockBatch[] = []

      if (productIds.length > 0) {
        const { data, error } = await supabase
          .from('product_stock_batches')
          .select('remaining_quantity, unit_cost')
          .in('product_id', productIds)

        if (error) throw error

        loadedStockBatches = (data || []) as StockBatch[]
      }

      setSales(loadedSales)
      setSaleItems(loadedSaleItems)
      setExpenses(loadedExpenses)
      setPurchases(loadedPurchases)
      setDebts(loadedDebts)
      setPayments(loadedPayments)
      setStockBatches(loadedStockBatches)
    } catch (err) {
      console.error('Report loading error:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Could not load reports.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReports()
  }, [businessId])

  // Date validation
  const invalidDateRange =
    Boolean(startDate && endDate && startDate > endDate)

  const isWithinDateRange = (date: string) => {
    const transactionDate = getTransactionDateString(date)

    if (startDate && transactionDate < startDate) return false
    if (endDate && transactionDate > endDate) return false

    return true
  }

  // Filter transactions
  const filteredSales = sales.filter((sale) =>
    isWithinDateRange(sale.sale_date)
  )

  const filteredSaleIds = new Set(
    filteredSales.map((sale) => sale.id)
  )

  const filteredSaleItems = saleItems.filter((item) =>
    filteredSaleIds.has(item.sale_id)
  )

  const filteredExpenses = expenses.filter((expense) =>
    isWithinDateRange(expense.expense_date)
  )

  const filteredPurchases = purchases.filter((purchase) =>
    isWithinDateRange(purchase.purchase_date)
  )

  // Financial calculations
  const totalSales = filteredSales.reduce(
    (sum, sale) => sum + Number(sale.total_amount || 0),
    0
  )

  // Group sold items by product for the Items Sold Report
  const soldProductMap = new Map<string, SoldProduct>()

  filteredSaleItems.forEach((item) => {
    const productName = item.product_name || 'Unnamed product'
    const existing = soldProductMap.get(productName)

    if (existing) {
      existing.quantity += Number(item.quantity || 0)
      existing.revenue += Number(item.subtotal || 0)
    } else {
      soldProductMap.set(productName, {
        product_name: productName,
        quantity: Number(item.quantity || 0),
        revenue: Number(item.subtotal || 0),
      })
    }
  })

  const soldProducts = Array.from(soldProductMap.values()).sort(
    (a, b) => b.revenue - a.revenue
  )

  const totalUnitsSold = filteredSaleItems.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  )

  const totalItemRevenue = soldProducts.reduce(
    (sum, item) => sum + item.revenue,
    0
  )

  const costOfGoodsSold = filteredSaleItems.reduce(
    (sum, item) =>
      sum + Number(item.cost_of_goods_sold || 0),
    0
  )

  const grossProfit = totalSales - costOfGoodsSold

  const totalExpenses = filteredExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0
  )

  const operatingProfit = grossProfit - totalExpenses

  const grossProfitMargin =
    totalSales > 0 ? (grossProfit / totalSales) * 100 : 0

  const operatingProfitMargin =
    totalSales > 0 ? (operatingProfit / totalSales) * 100 : 0

  const totalPurchases = filteredPurchases.reduce(
    (sum, purchase) =>
      sum + Number(purchase.total_amount || 0),
    0
  )

  // Debt calculations
  const debtBalances = loadedDebtBalances(debts, payments)

  const outstandingDebt = debtBalances.reduce(
    (sum, debt) => sum + debt.balance,
    0
  )

  const today = getDateString(new Date())

  const overdueDebt = debtBalances.reduce((sum, debt) => {
    if (
      debt.due_date &&
      debt.due_date < today &&
      debt.balance > 0
    ) {
      return sum + debt.balance
    }

    return sum
  }, 0)

  // Current stock value using remaining FIFO batches
  const stockValue = stockBatches.reduce(
    (sum, batch) =>
      sum +
      Number(batch.remaining_quantity || 0) *
        Number(batch.unit_cost || 0),
    0
  )

  // Expense category analysis
  const categoryMap: Record<string, number> = {}

  filteredExpenses.forEach((expense) => {
    const category = expense.category || 'Uncategorised'

    categoryMap[category] =
      (categoryMap[category] || 0) +
      Number(expense.amount || 0)
  })

  const expenseCategories: ExpenseCategory[] = Object.entries(
    categoryMap
  )
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount)

  const highestExpense = Math.max(
    1,
    ...expenseCategories.map((item) => item.amount)
  )

  // CSV export
  const exportCSV = () => {
    const rows = [
      ['Kibs Business Manager - Financial Report'],
      ['Reporting period', startDate || 'All time', endDate || ''],
      [],
      ['PROFIT AND LOSS STATEMENT'],
      ['Description', 'Amount'],
      ['Sales Revenue', totalSales],
      ['Cost of Goods Sold', costOfGoodsSold],
      ['Gross Profit', grossProfit],
      ['Operating Expenses', totalExpenses],
      ['Net Operating Profit', operatingProfit],
      ['Gross Profit Margin (%)', grossProfitMargin.toFixed(2)],
      ['Operating Profit Margin (%)', operatingProfitMargin.toFixed(2)],
      [],
      ['OTHER BUSINESS INFORMATION'],
      ['Purchases', totalPurchases],
      ['Outstanding Customer Debts', outstandingDebt],
      ['Overdue Customer Debts', overdueDebt],
      ['Current Stock Value', stockValue],
      [],
      ['ITEMS SOLD'],
      ['Product', 'Quantity Sold', 'Sales Revenue'],
      ...soldProducts.map((item) => [
        item.product_name,
        item.quantity,
        item.revenue,
      ]),
      ['Total Units Sold', totalUnitsSold],
      ['Total Item Revenue', totalItemRevenue],
      [],
      ['EXPENSES BY CATEGORY'],
      ['Category', 'Amount'],
      ...expenseCategories.map((item) => [
        item.category,
        item.amount,
      ]),
    ]

    const csv = rows
      .map((row) =>
        row
          .map((cell) =>
            `"${String(cell ?? '').replace(/"/g, '""')}"`
          )
          .join(',')
      )
      .join('\n')

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'kibs-business-financial-report.csv'
    link.click()

    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="inventory-loading">
        Loading financial reports...
      </div>
    )
  }

  return (
    <div className="inventory-page report-page">

      {/* HEADER */}
      <div className="inventory-heading">
        <div>
          <h2>Business Reports</h2>
          <p>
            Review financial performance, profitability and stock value.
          </p>
        </div>

        <div className="report-header-actions">
          <button onClick={loadReports}>
            Refresh Reports
          </button>

          <button onClick={exportCSV} disabled={invalidDateRange}>
            Export CSV
          </button>

          <button onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="inventory-message error">
          {error}
        </div>
      )}

      {/* REPORT FILTERS */}
      <section className="inventory-panel">
        <h3>Report Period</h3>

        <div className="report-period-buttons">
          <button
            className={period === 'today' ? 'selected' : ''}
            onClick={() => setReportingPeriod('today')}
          >
            Today
          </button>

          <button
            className={period === 'week' ? 'selected' : ''}
            onClick={() => setReportingPeriod('week')}
          >
            This Week
          </button>

          <button
            className={period === 'month' ? 'selected' : ''}
            onClick={() => setReportingPeriod('month')}
          >
            This Month
          </button>

          <button
            className={period === 'year' ? 'selected' : ''}
            onClick={() => setReportingPeriod('year')}
          >
            This Year
          </button>

          <button
            className={period === 'all' ? 'selected' : ''}
            onClick={() => setReportingPeriod('all')}
          >
            All Time
          </button>
        </div>

        <div className="inventory-form">
          <label>
            Start Date
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value)
                setPeriod('all')
              }}
            />
          </label>

          <label>
            End Date
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => {
                setEndDate(e.target.value)
                setPeriod('all')
              }}
            />
          </label>
        </div>

        {invalidDateRange && (
          <p className="report-error">
            The end date cannot be earlier than the start date.
          </p>
        )}

        <div className="inventory-actions">
          <button onClick={() => setReportingPeriod('all')}>
            Clear Dates
          </button>
        </div>
      </section>

      {!invalidDateRange && (
        <>
          {/* FINANCIAL SUMMARY */}
          <section className="inventory-summary">
            <div className="inventory-summary-card">
              <span>Total Sales Revenue</span>
              <strong>{formatMoney(totalSales)}</strong>
            </div>

            <div className="inventory-summary-card">
              <span>Cost of Goods Sold</span>
              <strong>{formatMoney(costOfGoodsSold)}</strong>
            </div>

            <div className="inventory-summary-card">
              <span>Gross Profit</span>
              <strong>{formatMoney(grossProfit)}</strong>
            </div>

            <div className="inventory-summary-card">
              <span>Operating Expenses</span>
              <strong>{formatMoney(totalExpenses)}</strong>
            </div>

            <div className="inventory-summary-card">
              <span>Net Operating Profit</span>
              <strong>{formatMoney(operatingProfit)}</strong>
            </div>

            <div className="inventory-summary-card">
              <span>Purchases</span>
              <strong>{formatMoney(totalPurchases)}</strong>
            </div>

            <div className="inventory-summary-card">
              <span>Outstanding Debts</span>
              <strong>{formatMoney(outstandingDebt)}</strong>
            </div>

            <div className="inventory-summary-card">
              <span>Current Stock Value</span>
              <strong>{formatMoney(stockValue)}</strong>
            </div>
          </section>

          {/* PROFIT AND LOSS */}
          <section className="inventory-panel">
            <h3>Profit and Loss Statement</h3>

            <p className="report-description">
              This statement calculates business operating performance
              for the selected reporting period.
            </p>

            <div className="inventory-table-wrap">
              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Amount</th>
                  </tr>
                </thead>

                <tbody>
                  <tr>
                    <td>Sales Revenue</td>
                    <td>{formatMoney(totalSales)}</td>
                  </tr>

                  <tr>
                    <td>Less: Cost of Goods Sold</td>
                    <td>{formatMoney(costOfGoodsSold)}</td>
                  </tr>

                  <tr className="report-total-row">
                    <td>Gross Profit</td>
                    <td>{formatMoney(grossProfit)}</td>
                  </tr>

                  <tr>
                    <td>Less: Operating Expenses</td>
                    <td>{formatMoney(totalExpenses)}</td>
                  </tr>

                  <tr className="report-profit-row">
                    <td>Net Operating Profit</td>
                    <td>{formatMoney(operatingProfit)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="report-margin-grid">
              <div>
                <span>Gross Profit Margin</span>
                <strong>{grossProfitMargin.toFixed(2)}%</strong>
              </div>

              <div>
                <span>Operating Profit Margin</span>
                <strong>{operatingProfitMargin.toFixed(2)}%</strong>
              </div>
            </div>
          </section>

          {/* ITEMS SOLD REPORT */}
          <section className="inventory-panel">
            <h3>Items Sold Report</h3>

            <p className="report-description">
              Products sold and the revenue generated during the selected
              reporting period.
            </p>

            <section className="inventory-summary">
              <div className="inventory-summary-card">
                <span>Total Units Sold</span>
                <strong>{totalUnitsSold.toLocaleString()}</strong>
              </div>

              <div className="inventory-summary-card">
                <span>Total Revenue from Items</span>
                <strong>{formatMoney(totalItemRevenue)}</strong>
              </div>
            </section>

            {soldProducts.length === 0 ? (
              <p>No items sold during this period.</p>
            ) : (
              <div className="inventory-table-wrap">
                <table className="inventory-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Quantity Sold</th>
                      <th>Sales Revenue</th>
                    </tr>
                  </thead>

                  <tbody>
                    {soldProducts.map((item) => (
                      <tr key={item.product_name}>
                        <td>{item.product_name}</td>
                        <td>{item.quantity.toLocaleString()}</td>
                        <td>{formatMoney(item.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>

                  <tfoot>
                    <tr className="report-total-row">
                      <td>Total</td>
                      <td>{totalUnitsSold.toLocaleString()}</td>
                      <td>{formatMoney(totalItemRevenue)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          {/* EXPENSE BREAKDOWN */}
          <section className="inventory-panel">
            <h3>Expense Analysis by Category</h3>

            {expenseCategories.length === 0 ? (
              <p>No expenses recorded for this period.</p>
            ) : (
              <div className="report-expense-list">
                {expenseCategories.map((item) => (
                  <div
                    className="report-expense-item"
                    key={item.category}
                  >
                    <div className="report-expense-heading">
                      <strong>{item.category}</strong>
                      <span>{formatMoney(item.amount)}</span>
                    </div>

                    <div className="report-expense-track">
                      <div
                        className="report-expense-bar"
                        style={{
                          width: `${(item.amount / highestExpense) * 100}%`,
                        }}
                      />
                    </div>

                    <small>
                      {totalExpenses > 0
                        ? `${((item.amount / totalExpenses) * 100).toFixed(1)}% of expenses`
                        : '0% of expenses'}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* OTHER BUSINESS INFORMATION */}
          <section className="inventory-panel">
            <h3>Other Business Information</h3>

            <div className="inventory-table-wrap">
              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Amount</th>
                  </tr>
                </thead>

                <tbody>
                  <tr>
                    <td>Total Purchases in Selected Period</td>
                    <td>{formatMoney(totalPurchases)}</td>
                  </tr>

                  <tr>
                    <td>Outstanding Customer Debts</td>
                    <td>{formatMoney(outstandingDebt)}</td>
                  </tr>

                  <tr>
                    <td>Overdue Customer Debts</td>
                    <td>{formatMoney(overdueDebt)}</td>
                  </tr>

                  <tr>
                    <td>Current FIFO Stock Valuation</td>
                    <td>{formatMoney(stockValue)}</td>
                  </tr>

                  <tr>
                    <td>Number of Sales</td>
                    <td>{filteredSales.length.toLocaleString()}</td>
                  </tr>

                  <tr>
                    <td>Number of Purchases</td>
                    <td>{filteredPurchases.length.toLocaleString()}</td>
                  </tr>

                  <tr>
                    <td>Number of Expense Records</td>
                    <td>{filteredExpenses.length.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="report-description">
              Stock valuation is the current value of remaining inventory,
              not a historical valuation for the selected date range.
              Outstanding and overdue debts show current balances.
            </p>
          </section>
        </>
      )}
    </div>
  )
}

// Calculate each debt's remaining balance separately
function loadedDebtBalances(
  debts: Debt[],
  payments: DebtPayment[]
) {
  return debts.map((debt) => {
    const paid = payments
      .filter((payment) => payment.debt_id === debt.id)
      .reduce(
        (sum, payment) => sum + Number(payment.amount || 0),
        0
      )

    return {
      id: debt.id,
      due_date: debt.due_date,
      balance: Math.max(
        0,
        Number(debt.amount || 0) - paid
      ),
    }
  })
}

export default Reports
