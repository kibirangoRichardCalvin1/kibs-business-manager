
import LandingPage from './LandingPage'
import AdminDashboard from './AdminDashboard'
import './styles/Shared.css'
import Settings from './Settings'
import { useEffect, useState } from 'react'
import Auth from './Auth'
import BusinessSetup from './BusinessSetup'
import Sales from './Sales'
import Inventory from './Inventory'
import Purchases from './Purchases'
import Expenses from './Expenses'
import Debts from './Debts'
import Reports from './Reports'
import { businessModules } from './businessConfig'
import { supabase } from './supabase'
import './App.css'

type Business = {
  id: string
  name: string
  business_type: string
  currency: string
}

type Period =
  | 'today'
  | 'yesterday'
  | 'week'
  | 'month'
  | 'year'
  | 'all'
  | 'custom'

type DateRange = {
  start: string | null
  end: string | null
  previousStart: string | null
  previousEnd: string | null
}

type DashboardStats = {
  sales: number
  expenses: number
  products: number
  debts: number
  grossProfit: number
  lowStock: number
  costOfGoodsSold: number
  netOperatingProfit: number
  stockValue: number
  purchases: number
  overdueDebts: number
  outOfStock: number
}

type RecentTransaction = {
  id: string
  type: 'Sale' | 'Expense' | 'Purchase'
  title: string
  amount: number
  date: string
}

type SalesTrend = {
  date: string
  amount: number
}

type ExpenseCategory = {
  category: string
  amount: number
}

type StockMovement = {
  id: string
  product: string
  type: string
  quantity: number
  date: string
  notes: string
}

const emptyStats: DashboardStats = {
  sales: 0,
  expenses: 0,
  products: 0,
  debts: 0,
  grossProfit: 0,
  lowStock: 0,
  costOfGoodsSold: 0,
  netOperatingProfit: 0,
  stockValue: 0,
  purchases: 0,
  overdueDebts: 0,
  outOfStock: 0,
}

function dateString(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(date: Date, days: number) {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

function getDateRange(
  period: Period,
  customStart: string,
  customEnd: string
): DateRange {
  const today = new Date()
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  )

  let start: Date | null = null
  let end: Date | null = addDays(todayStart, 1)

  if (period === 'today') {
    start = todayStart
  }

  if (period === 'yesterday') {
    start = addDays(todayStart, -1)
    end = todayStart
  }

  if (period === 'week') {
    const day = todayStart.getDay()
    const mondayOffset = day === 0 ? 6 : day - 1
    start = addDays(todayStart, -mondayOffset)
  }

  if (period === 'month') {
    start = new Date(today.getFullYear(), today.getMonth(), 1)
  }

  if (period === 'year') {
    start = new Date(today.getFullYear(), 0, 1)
  }

  if (period === 'custom') {
    start = customStart
      ? new Date(`${customStart}T00:00:00`)
      : todayStart

    end = customEnd
      ? addDays(new Date(`${customEnd}T00:00:00`), 1)
      : addDays(todayStart, 1)
  }

  if (period === 'all') {
    return {
      start: null,
      end: null,
      previousStart: null,
      previousEnd: null,
    }
  }

  if (!start || !end) {
    return {
      start: null,
      end: null,
      previousStart: null,
      previousEnd: null,
    }
  }

  const duration = Math.round(
    (end.getTime() - start.getTime()) / 86400000
  )

  const previousEnd = start
  const previousStart = addDays(previousEnd, -duration)

  return {
    start: dateString(start),
    end: dateString(end),
    previousStart: dateString(previousStart),
    previousEnd: dateString(previousEnd),
  }
}

function App() {
  const [session, setSession] = useState<any>(null)
  const [checkingSession, setCheckingSession] = useState(true)

  const [showAuth, setShowAuth] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup')

  const [isAdmin, setIsAdmin] = useState(false)
  const [checkingAdmin, setCheckingAdmin] = useState(true)

  const [business, setBusiness] = useState<Business | null>(null)
  const [checkingBusiness, setCheckingBusiness] = useState(true)
  const [businessError, setBusinessError] = useState('')

  const [activePage, setActivePage] = useState('Dashboard')

  const [period, setPeriod] = useState<Period>('today')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')

  const [dashboardStats, setDashboardStats] =
    useState<DashboardStats>(emptyStats)

  const [recentTransactions, setRecentTransactions] =
    useState<RecentTransaction[]>([])

  const [salesTrend, setSalesTrend] = useState<SalesTrend[]>([])
  const [expenseCategories, setExpenseCategories] =
    useState<ExpenseCategory[]>([])
  const [stockMovements, setStockMovements] =
    useState<StockMovement[]>([])

  const [previousSales, setPreviousSales] = useState(0)
  const [previousExpenses, setPreviousExpenses] = useState(0)

  const [statsLoading, setStatsLoading] = useState(false)
  const [statsError, setStatsError] = useState('')
  const [statsRefresh, setStatsRefresh] = useState(0)

  const [showAllTransactions, setShowAllTransactions] =
    useState(false)

  // Authentication
  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error('Session error:', error)

      setSession(data.session)
      setCheckingSession(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  // Check administrator access
  useEffect(() => {
    let active = true

    const checkAdmin = async () => {
      if (!session?.user?.id) {
        setIsAdmin(false)
        setCheckingAdmin(false)
        return
      }

      setCheckingAdmin(true)

      const { data, error } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', session.user.id)
        .maybeSingle()

      if (!active) return

      if (error) {
        console.error('Administrator check failed:', error)
        setIsAdmin(false)
      } else {
        setIsAdmin(!!data)
      }

      setCheckingAdmin(false)
    }

    checkAdmin()

    return () => {
      active = false
    }
  }, [session?.user?.id])

  // Load business
  useEffect(() => {
    let active = true

    const loadBusiness = async () => {
      if (!session?.user?.id) {
        setBusiness(null)
        setCheckingBusiness(false)
        return
      }

      setCheckingBusiness(true)
      setBusinessError('')

      const { data, error } = await supabase
        .from('businesses')
        .select('id, name, business_type, currency')
        .eq('owner_id', session.user.id)
        .limit(1)
        .maybeSingle()

      if (!active) return

      if (error) {
        setBusinessError(error.message)
        setBusiness(null)
      } else {
        setBusiness(data)
      }

      setCheckingBusiness(false)
    }

    loadBusiness()

    return () => {
      active = false
    }
  }, [session?.user?.id])

  const dateRange = getDateRange(period, customStart, customEnd)

  // Dashboard data
  useEffect(() => {
    let active = true

    const loadDashboard = async () => {
      if (!business?.id) return

      setStatsLoading(true)
      setStatsError('')

      try {
        let salesQuery = supabase
          .from('sales')
          .select('id, total_amount, sale_date')
          .eq('business_id', business.id)
          .order('sale_date', { ascending: false })
          .limit(2000)

        let expensesQuery = supabase
          .from('expenses')
          .select('id, amount, category, description, expense_date')
          .eq('business_id', business.id)
          .order('expense_date', { ascending: false })
          .limit(2000)

        let purchasesQuery = supabase
          .from('purchases')
          .select('id, total_amount, supplier_name, purchase_date')
          .eq('business_id', business.id)
          .order('purchase_date', { ascending: false })
          .limit(2000)

        if (dateRange.start) {
          salesQuery = salesQuery.gte('sale_date', dateRange.start)
          expensesQuery = expensesQuery.gte(
            'expense_date',
            dateRange.start
          )
          purchasesQuery = purchasesQuery.gte(
            'purchase_date',
            dateRange.start
          )
        }

        if (dateRange.end) {
          salesQuery = salesQuery.lt('sale_date', dateRange.end)
          expensesQuery = expensesQuery.lt(
            'expense_date',
            dateRange.end
          )
          purchasesQuery = purchasesQuery.lt(
            'purchase_date',
            dateRange.end
          )
        }

        const [
          salesResult,
          expensesResult,
          purchasesResult,
          productsResult,
          debtsResult,
          settingsResult,
        ] = await Promise.all([
          salesQuery,
          expensesQuery,
          purchasesQuery,

          supabase
            .from('products')
            .select('id, name, quantity')
            .eq('business_id', business.id),

          supabase
            .from('debts')
            .select('id, amount, due_date')
            .eq('business_id', business.id),

          supabase
            .from('business_settings')
            .select('low_stock_alert')
            .eq('business_id', business.id)
            .maybeSingle(),
        ])

        if (salesResult.error) throw salesResult.error
        if (expensesResult.error) throw expensesResult.error
        if (purchasesResult.error) throw purchasesResult.error
        if (productsResult.error) throw productsResult.error
        if (debtsResult.error) throw debtsResult.error
        if (settingsResult.error) throw settingsResult.error

        const sales = salesResult.data || []
        const expenses = expensesResult.data || []
        const purchases = purchasesResult.data || []
        const products = productsResult.data || []
        const debts = debtsResult.data || []

        const salesTotal = sales.reduce(
          (sum, sale) =>
            sum + Number(sale.total_amount || 0),
          0
        )

        const expensesTotal = expenses.reduce(
          (sum, expense) =>
            sum + Number(expense.amount || 0),
          0
        )

        const purchasesTotal = purchases.reduce(
          (sum, purchase) =>
            sum + Number(purchase.total_amount || 0),
          0
        )

        // FIFO cost of goods sold
        const saleIds = sales.map((sale) => sale.id)
        let costOfGoodsSold = 0

        if (saleIds.length > 0) {
          const { data, error } = await supabase
            .from('sale_items')
            .select('cost_of_goods_sold')
            .in('sale_id', saleIds)

          if (error) throw error

          costOfGoodsSold = (data || []).reduce(
            (sum, item) =>
              sum + Number(item.cost_of_goods_sold || 0),
            0
          )
        }

        const grossProfit = salesTotal - costOfGoodsSold
        const netOperatingProfit = grossProfit - expensesTotal

        // Inventory levels
        const threshold = Number(
          settingsResult.data?.low_stock_alert ?? 5
        )

        const lowStock = products.filter(
          (product) =>
            Number(product.quantity || 0) > 0 &&
            Number(product.quantity || 0) <= threshold
        ).length

        const outOfStock = products.filter(
          (product) => Number(product.quantity || 0) <= 0
        ).length

        // FIFO stock valuation
        const productIds = products.map((product) => product.id)
        let stockValue = 0

        if (productIds.length > 0) {
          const { data, error } = await supabase
            .from('product_stock_batches')
            .select('remaining_quantity, unit_cost')
            .in('product_id', productIds)

          if (error) throw error

          stockValue = (data || []).reduce(
            (sum, batch) =>
              sum +
              Number(batch.remaining_quantity || 0) *
                Number(batch.unit_cost || 0),
            0
          )
        }

        // Outstanding and overdue debts
        const debtIds = debts.map((debt) => debt.id)

        let payments: {
          debt_id: string
          amount: number
        }[] = []

        if (debtIds.length > 0) {
          const { data, error } = await supabase
            .from('debt_payments')
            .select('debt_id, amount')
            .in('debt_id', debtIds)

          if (error) throw error
          payments = data || []
        }

        const today = dateString(new Date())

        let outstandingDebts = 0
        let overdueDebts = 0

        debts.forEach((debt) => {
          const paid = payments
            .filter((payment) => payment.debt_id === debt.id)
            .reduce(
              (sum, payment) =>
                sum + Number(payment.amount || 0),
              0
            )

          const balance = Math.max(
            0,
            Number(debt.amount || 0) - paid
          )

          outstandingDebts += balance

          if (debt.due_date && debt.due_date < today && balance > 0) {
            overdueDebts += balance
          }
        })

        // Previous period comparison
        let oldSales = 0
        let oldExpenses = 0

        if (dateRange.previousStart && dateRange.previousEnd) {
          const [oldSalesResult, oldExpensesResult] =
            await Promise.all([
              supabase
                .from('sales')
                .select('total_amount')
                .eq('business_id', business.id)
                .gte('sale_date', dateRange.previousStart)
                .lt('sale_date', dateRange.previousEnd),

              supabase
                .from('expenses')
                .select('amount')
                .eq('business_id', business.id)
                .gte('expense_date', dateRange.previousStart)
                .lt('expense_date', dateRange.previousEnd),
            ])

          if (oldSalesResult.error) throw oldSalesResult.error
          if (oldExpensesResult.error) throw oldExpensesResult.error

          oldSales = (oldSalesResult.data || []).reduce(
            (sum, item) =>
              sum + Number(item.total_amount || 0),
            0
          )

          oldExpenses = (oldExpensesResult.data || []).reduce(
            (sum, item) =>
              sum + Number(item.amount || 0),
            0
          )
        }

        // Sales trend grouped by date
        const trendMap: Record<string, number> = {}

        sales.forEach((sale) => {
          const key = sale.sale_date
          trendMap[key] =
            (trendMap[key] || 0) + Number(sale.total_amount || 0)
        })

        const trend = Object.entries(trendMap)
          .map(([date, amount]) => ({ date, amount }))
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(-14)

        // Expenses grouped by category
        const categoryMap: Record<string, number> = {}

        expenses.forEach((expense) => {
          const category = expense.category || 'Uncategorised'
          categoryMap[category] =
            (categoryMap[category] || 0) +
            Number(expense.amount || 0)
        })

        const categories = Object.entries(categoryMap)
          .map(([category, amount]) => ({ category, amount }))
          .sort((a, b) => b.amount - a.amount)

        // Recent transactions
        const recentSales: RecentTransaction[] = sales
          .slice(0, 8)
          .map((sale) => ({
            id: sale.id,
            type: 'Sale',
            title: 'Sales transaction',
            amount: Number(sale.total_amount || 0),
            date: sale.sale_date,
          }))

        const recentExpenses: RecentTransaction[] = expenses
          .slice(0, 8)
          .map((expense) => ({
            id: expense.id,
            type: 'Expense',
            title:
              expense.description ||
              expense.category ||
              'Business expense',
            amount: Number(expense.amount || 0),
            date: expense.expense_date,
          }))

        const recentPurchases: RecentTransaction[] = purchases
          .slice(0, 8)
          .map((purchase) => ({
            id: purchase.id,
            type: 'Purchase',
            title: purchase.supplier_name
              ? `Purchase from ${purchase.supplier_name}`
              : 'Stock purchase',
            amount: Number(purchase.total_amount || 0),
            date: purchase.purchase_date,
          }))

        const transactions = [
          ...recentSales,
          ...recentExpenses,
          ...recentPurchases,
        ].sort(
          (a, b) =>
            new Date(b.date).getTime() -
            new Date(a.date).getTime()
        )

        // Recent stock movements
        let movementRows: StockMovement[] = []

        if (productIds.length > 0) {
          const { data, error } = await supabase
            .from('stock_movements')
            .select(
              'id, product_id, movement_type, quantity, notes, movement_date'
            )
            .in('product_id', productIds)
            .order('movement_date', { ascending: false })
            .limit(10)

          if (error) throw error

          movementRows = (data || []).map((movement) => {
            const product = products.find(
              (item) => item.id === movement.product_id
            )

            return {
              id: movement.id,
              product: product?.name || 'Product',
              type: movement.movement_type,
              quantity: Number(movement.quantity || 0),
              date: movement.movement_date,
              notes: movement.notes || '',
            }
          })
        }

        if (!active) return

        setDashboardStats({
          sales: salesTotal,
          expenses: expensesTotal,
          products: products.length,
          debts: outstandingDebts,
          grossProfit,
          lowStock,
          costOfGoodsSold,
          netOperatingProfit,
          stockValue,
          purchases: purchasesTotal,
          overdueDebts,
          outOfStock,
        })

        setPreviousSales(oldSales)
        setPreviousExpenses(oldExpenses)
        setRecentTransactions(transactions)
        setSalesTrend(trend)
        setExpenseCategories(categories)
        setStockMovements(movementRows)
      } catch (error) {
        console.error('Dashboard loading error:', error)

        if (active) {
          setStatsError(
            error instanceof Error
              ? error.message
              : 'Could not load dashboard information.'
          )
        }
      } finally {
        if (active) setStatsLoading(false)
      }
    }

    loadDashboard()

    return () => {
      active = false
    }
  }, [
    business?.id,
    statsRefresh,
    period,
    customStart,
    customEnd,
  ])

  // Refresh
  const refreshDashboard = () => {
    setStatsRefresh((previous) => previous + 1)
  }

  // Currency formatting
  const formatMoney = (amount: number) => {
    return `${business?.currency || 'UGX'} ${amount.toLocaleString()}`
  }

  // Percentage comparison
  const percentageChange = (current: number, previous: number) => {
    if (previous === 0) {
      return current === 0 ? '0%' : 'New'
    }

    const change = ((current - previous) / previous) * 100
    return `${change > 0 ? '+' : ''}${change.toFixed(1)}%`
  }

  // CSV export
  const exportCSV = () => {
    const rows = [
      ['Kibs Business Manager Dashboard'],
      ['Business', business?.name || ''],
      ['Business Type', business?.business_type || ''],
      ['Period', period],
      [],
      ['Financial Summary'],
      ['Revenue', dashboardStats.sales],
      ['Cost of Goods Sold', dashboardStats.costOfGoodsSold],
      ['Gross Profit', dashboardStats.grossProfit],
      ['Operating Expenses', dashboardStats.expenses],
      ['Net Operating Profit', dashboardStats.netOperatingProfit],
      ['Purchases', dashboardStats.purchases],
      ['Outstanding Debts', dashboardStats.debts],
      ['Overdue Debts', dashboardStats.overdueDebts],
      ['Stock Value', dashboardStats.stockValue],
      [],
      ['Recent Transactions'],
      ['Type', 'Description', 'Amount', 'Date'],
      ...recentTransactions.map((item) => [
        item.type,
        item.title,
        item.amount,
        item.date,
      ]),
    ]

    const csv = rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n')

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'kibs-business-dashboard.csv'
    link.click()

    URL.revokeObjectURL(url)
  }

  // Loading authentication
  if (checkingSession) {
    return (
      <div className="loading-screen">
        Loading Kibs Business Manager...
      </div>
    )
  }

  // Public website and authentication
  if (!session) {
    if (!showAuth) {
      return (
        <LandingPage
          onLogin={() => {
            setAuthMode('login')
            setShowAuth(true)
          }}
          onRegister={() => {
            setAuthMode('signup')
            setShowAuth(true)
          }}
        />
      )
    }

    return (
      <Auth
        key={authMode}
        initialMode={authMode}
        onLogin={() => {
          setShowAuth(false)
        }}
      />
    )
  }

  // Loading administrator status
  if (checkingAdmin) {
    return (
      <div className="loading-screen">
        Checking account permissions...
      </div>
    )
  }

  // Administrator dashboard
  if (isAdmin) {
    return <AdminDashboard />
  }

  // Loading business
  if (checkingBusiness) {
    return (
      <div className="loading-screen">
        Loading your business...
      </div>
    )
  }

  // Business error
  if (businessError) {
    return (
      <div className="loading-screen">
        <p>Could not load your business: {businessError}</p>
        <button onClick={() => window.location.reload()}>
          Try Again
        </button>
      </div>
    )
  }

  // Business setup
  if (!business) {
    return (
      <BusinessSetup
        onComplete={async () => {
          setCheckingBusiness(true)

          const { data, error } = await supabase
            .from('businesses')
            .select('id, name, business_type, currency')
            .eq('owner_id', session.user.id)
            .limit(1)
            .maybeSingle()

          if (error) {
            setBusinessError(error.message)
          } else {
            setBusiness(data)
          }

          setCheckingBusiness(false)
        }}
      />
    )
  }

  const menuItems =
    businessModules[business.business_type] || businessModules.Other

  const implementedPages = [
    'Sales',
    'Inventory',
    'Purchases',
    'Expenses',
    'Debts',
    'Reports',
    'Settings',
  ]

  const quickActions = menuItems.filter((item) =>
    implementedPages.includes(item)
  )

  const maximumSale = Math.max(
    1,
    ...salesTrend.map((item) => item.amount)
  )

  const maximumExpense = Math.max(
    1,
    ...expenseCategories.map((item) => item.amount)
  )

  const visibleTransactions = showAllTransactions
    ? recentTransactions
    : recentTransactions.slice(0, 8)

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img
            src={`${import.meta.env.BASE_URL}kibs-business-manager.png`}
            alt="Kibs Business Manager"
            className="sidebar-logo"
          />
          <h2>KIBS</h2>
          <p className="brand-subtitle">Business Manager</p>
          <small>Manage • Grow • Succeed</small>
        </div>

        <nav>
          {menuItems.map((item) => (
            <a
              href="#"
              key={item}
              className={activePage === item ? 'active' : ''}
              onClick={(e) => {
                e.preventDefault()
                setActivePage(item)
              }}
            >
              {item}
            </a>
          ))}
        </nav>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="business-header">
            <span>CURRENT BUSINESS</span>
            <h1>{business.name}</h1>
            <p>
              {business.business_type} | {activePage}
            </p>
          </div>
        </header>

        {activePage === 'Dashboard' && (
          <div className="dashboard-container">
            <section className="dashboard-heading">
              <div>
                <h2>Business Overview</h2>
                <p>
                  Monitor your business performance and daily operations.
                </p>
              </div>

              <div className="dashboard-controls">
                <button
                  onClick={refreshDashboard}
                  disabled={statsLoading}
                  className="refresh-button"
                >
                  {statsLoading ? 'Refreshing...' : '↻ Refresh'}
                </button>

                <button
                  onClick={exportCSV}
                  className="export-button"
                >
                  Export CSV
                </button>

                <button
                  onClick={() => window.print()}
                  className="export-button"
                >
                  Print / PDF
                </button>
              </div>
            </section>

            <section className="dashboard-filter">
              <label htmlFor="period-filter">Reporting period</label>

              <select
                id="period-filter"
                value={period}
                onChange={(e) => setPeriod(e.target.value as Period)}
              >
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="week">This week</option>
                <option value="month">This month</option>
                <option value="year">This year</option>
                <option value="all">All time</option>
                <option value="custom">Custom dates</option>
              </select>

              {period === 'custom' && (
                <>
                  <label htmlFor="custom-start">From</label>
                  <input
                    id="custom-start"
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                  />

                  <label htmlFor="custom-end">To</label>
                  <input
                    id="custom-end"
                    type="date"
                    value={customEnd}
                    min={customStart || undefined}
                    onChange={(e) => setCustomEnd(e.target.value)}
                  />
                </>
              )}
            </section>

            {statsLoading && (
              <p className="dashboard-status">
                Updating dashboard information...
              </p>
            )}

            {statsError && (
              <p className="dashboard-error">
                Dashboard error: {statsError}
              </p>
            )}

            <section className="dashboard-section">
              <h2>Financial Overview</h2>

              <div className="dashboard-stats-grid">
                <div className="stat-card">
                  <h3>Revenue</h3>
                  <p>{formatMoney(dashboardStats.sales)}</p>
                  <small>
                    Previous period: {formatMoney(previousSales)} (
                    {percentageChange(
                      dashboardStats.sales,
                      previousSales
                    )}
                    )
                  </small>
                </div>

                <div className="stat-card">
                  <h3>Cost of Goods Sold</h3>
                  <p>
                    {formatMoney(dashboardStats.costOfGoodsSold)}
                  </p>
                </div>

                <div className="stat-card">
                  <h3>Gross Profit</h3>
                  <p>{formatMoney(dashboardStats.grossProfit)}</p>
                </div>

                <div className="stat-card">
                  <h3>Operating Expenses</h3>
                  <p>{formatMoney(dashboardStats.expenses)}</p>
                  <small>
                    Previous period: {formatMoney(previousExpenses)} (
                    {percentageChange(
                      dashboardStats.expenses,
                      previousExpenses
                    )}
                    )
                  </small>
                </div>

                <div className="stat-card">
                  <h3>Net Operating Profit</h3>
                  <p>
                    {formatMoney(dashboardStats.netOperatingProfit)}
                  </p>
                </div>

                <div className="stat-card">
                  <h3>Purchases</h3>
                  <p>{formatMoney(dashboardStats.purchases)}</p>
                </div>
              </div>
            </section>

            <section className="dashboard-section">
              <h2>Sales Performance</h2>

              {salesTrend.length === 0 ? (
                <p>No sales recorded for this period.</p>
              ) : (
                <div className="sales-chart">
                  {salesTrend.map((item) => (
                    <div
                      className="sales-chart-column"
                      key={item.date}
                    >
                      <div className="sales-chart-value">
                        {item.amount.toLocaleString()}
                      </div>

                      <div className="sales-chart-track">
                        <div
                          className="sales-chart-bar"
                          style={{
                            height: `${Math.max(
                              4,
                              (item.amount / maximumSale) * 100
                            )}%`,
                          }}
                        />
                      </div>

                      <small>
                        {new Date(
                          `${item.date}T00:00:00`
                        ).toLocaleDateString(undefined, {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </small>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="dashboard-section">
              <h2>Expense Analysis</h2>

              {expenseCategories.length === 0 ? (
                <p>No expenses recorded for this period.</p>
              ) : (
                <div className="expense-analysis">
                  {expenseCategories.map((item) => (
                    <div
                      className="expense-category-row"
                      key={item.category}
                    >
                      <div className="expense-category-heading">
                        <strong>{item.category}</strong>
                        <span>{formatMoney(item.amount)}</span>
                      </div>

                      <div className="expense-category-track">
                        <div
                          className="expense-category-bar"
                          style={{
                            width: `${
                              (item.amount / maximumExpense) * 100
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="dashboard-section">
              <h2>Inventory Health</h2>

              <div className="dashboard-stats-grid">
                <div className="stat-card">
                  <h3>Total Products</h3>
                  <p>{dashboardStats.products}</p>
                </div>

                <div className="stat-card">
                  <h3>Stock Valuation</h3>
                  <p>{formatMoney(dashboardStats.stockValue)}</p>
                </div>

                <div className="stat-card">
                  <h3>Low Stock</h3>
                  <p>{dashboardStats.lowStock}</p>
                </div>

                <div className="stat-card">
                  <h3>Out of Stock</h3>
                  <p>{dashboardStats.outOfStock}</p>
                </div>
              </div>
            </section>

            <section className="dashboard-section">
              <h2>Debt Management</h2>

              <div className="dashboard-stats-grid">
                <div className="stat-card">
                  <h3>Outstanding Debts</h3>
                  <p>{formatMoney(dashboardStats.debts)}</p>
                </div>

                <div className="stat-card">
                  <h3>Overdue Debts</h3>
                  <p>{formatMoney(dashboardStats.overdueDebts)}</p>
                </div>
              </div>
            </section>

            <section className="dashboard-section">
              <h2>Business Alerts</h2>

              <div className="dashboard-alerts">
                {dashboardStats.outOfStock > 0 && (
                  <div className="dashboard-alert danger">
                    <strong>Out of stock</strong>
                    <p>
                      {dashboardStats.outOfStock} products have no
                      available stock.
                    </p>
                    <button
                      onClick={() => setActivePage('Inventory')}
                    >
                      View Inventory
                    </button>
                  </div>
                )}

                {dashboardStats.lowStock > 0 && (
                  <div className="dashboard-alert warning">
                    <strong>Low stock warning</strong>
                    <p>
                      {dashboardStats.lowStock} products are at or
                      below the low-stock threshold.
                    </p>
                    <button
                      onClick={() => setActivePage('Inventory')}
                    >
                      Check Stock
                    </button>
                  </div>
                )}

                {dashboardStats.overdueDebts > 0 && (
                  <div className="dashboard-alert warning">
                    <strong>Overdue customer debts</strong>
                    <p>
                      {formatMoney(dashboardStats.overdueDebts)} is
                      overdue.
                    </p>
                    <button onClick={() => setActivePage('Debts')}>
                      Review Debts
                    </button>
                  </div>
                )}

                {dashboardStats.outOfStock === 0 &&
                  dashboardStats.lowStock === 0 &&
                  dashboardStats.overdueDebts === 0 && (
                    <p>No major business alerts at the moment.</p>
                  )}
              </div>
            </section>

            <section className="dashboard-section">
              <h2>Recent Stock Movements</h2>

              {stockMovements.length === 0 ? (
                <p>No stock movements recorded.</p>
              ) : (
                <div className="dashboard-table-wrapper">
                  <table className="dashboard-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Movement</th>
                        <th>Quantity</th>
                        <th>Date</th>
                        <th>Notes</th>
                      </tr>
                    </thead>

                    <tbody>
                      {stockMovements.map((movement) => (
                        <tr key={movement.id}>
                          <td>{movement.product}</td>
                          <td>{movement.type}</td>
                          <td>{movement.quantity}</td>
                          <td>{movement.date}</td>
                          <td>{movement.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="dashboard-section">
              <div className="dashboard-section-header">
                <h2>Quick Actions</h2>

                <button
                  className="refresh-button"
                  onClick={refreshDashboard}
                  disabled={statsLoading}
                >
                  {statsLoading
                    ? 'Refreshing...'
                    : '↻ Refresh Dashboard'}
                </button>
              </div>

              <div className="quick-actions">
                {quickActions.map((action) => (
                  <button
                    key={action}
                    className="quick-action-button"
                    onClick={() => setActivePage(action)}
                  >
                    + {action}
                  </button>
                ))}
              </div>
            </section>

            <section className="dashboard-section">
              <h2>Recent Transactions</h2>

              {visibleTransactions.length === 0 ? (
                <p>No transactions available for this period.</p>
              ) : (
                <div className="recent-transactions">
                  {visibleTransactions.map((transaction) => (
                    <div
                      className="transaction-row"
                      key={`${transaction.type}-${transaction.id}`}
                    >
                      <div>
                        <strong>{transaction.type}</strong>
                        <p>{transaction.title}</p>
                        <small>
                          {new Date(
                            `${transaction.date}T00:00:00`
                          ).toLocaleDateString()}
                        </small>
                      </div>

                      <strong>
                        {formatMoney(transaction.amount)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}

              {recentTransactions.length > 8 && (
                <button
                  className="export-button"
                  onClick={() =>
                    setShowAllTransactions((previous) => !previous)
                  }
                >
                  {showAllTransactions
                    ? 'Show Less'
                    : 'Show More Transactions'}
                </button>
              )}
            </section>
          </div>
        )}

        {/* INVENTORY */}
        {activePage === 'Inventory' && (
          <Inventory
            businessId={business.id}
            currency={business.currency}
            onInventoryChange={refreshDashboard}
          />
        )}

        {/* SALES */}
        {activePage === 'Sales' && (
          <Sales
            businessId={business.id}
            currency={business.currency}
            onSaleComplete={refreshDashboard}
          />
        )}

        {/* PURCHASES */}
        {activePage === 'Purchases' && (
          <Purchases
            businessId={business.id}
            currency={business.currency}
            onPurchaseComplete={refreshDashboard}
          />
        )}

        {/* EXPENSES */}
        {activePage === 'Expenses' && (
          <Expenses
            businessId={business.id}
            currency={business.currency}
          />
        )}

        {/* DEBTS */}
        {activePage === 'Debts' && (
          <Debts
            businessId={business.id}
            currency={business.currency}
          />
        )}

        {/* REPORTS */}
        {activePage === 'Reports' && (
          <Reports
            businessId={business.id}
            currency={business.currency}
          />
        )}

        {/* SETTINGS */}
        {activePage === 'Settings' && (
          <Settings
            businessId={business.id}
            businessName={business.name}
            businessType={business.business_type}
            currency={business.currency}
            onBusinessUpdated={async () => {
              const { data, error } = await supabase
                .from('businesses')
                .select('id, name, business_type, currency')
                .eq('id', business.id)
                .single()

              if (error) {
                console.error(
                  'Could not refresh business:',
                  error
                )
                return
              }

              setBusiness(data)
            }}
          />
        )}

        {/* OTHER BUSINESS MODULES */}
        {activePage !== 'Dashboard' &&
          activePage !== 'Sales' &&
          activePage !== 'Inventory' &&
          activePage !== 'Purchases' &&
          activePage !== 'Expenses' &&
          activePage !== 'Debts' &&
          activePage !== 'Reports' &&
          activePage !== 'Settings' && (
            <section className="welcome-card">
              <h2>{activePage}</h2>
              <p>
                This module will be developed for your business type.
              </p>
            </section>
          )}
      </main>
    </div>
  )
}

export default App
