import './styles/Expenses.css'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

type Expense = {
  id: string
  business_id: string
  category: string
  description: string | null
  amount: number
  expense_date: string
  created_at: string
}

type ExpensesProps = {
  businessId: string
  currency: string
}

const categories = [
  'Rent',
  'Transport',
  'Utilities',
  'Salaries',
  'Food',
  'Supplies',
  'Maintenance',
  'Marketing',
  'Communication',
  'Other',
]

function getToday() {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function Expenses({ businessId, currency }: ExpensesProps) {
  const [expenses, setExpenses] = useState<Expense[]>([])

  const [category, setCategory] = useState('Transport')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [expenseDate, setExpenseDate] = useState(getToday())

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')

  const formatMoney = (value: number) =>
    `${currency} ${value.toLocaleString()}`

  const loadExpenses = async () => {
    setLoading(true)
    setError('')

    try {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .eq('business_id', businessId)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (error) throw error

      setExpenses((data || []) as Expense[])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load expenses.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadExpenses()
  }, [businessId])

  const recordExpense = async () => {
    setError('')
    setSuccess('')

    const expenseAmount = Number(amount)

    if (!category || !amount || !expenseDate) {
      setError('Please fill in the category, amount and date.')
      return
    }

    if (
      !Number.isFinite(expenseAmount) ||
      expenseAmount <= 0
    ) {
      setError('Enter a valid expense amount greater than zero.')
      return
    }

    setSaving(true)

    try {
      const { error } = await supabase
        .from('expenses')
        .insert({
          business_id: businessId,
          category,
          description: description.trim() || null,
          amount: expenseAmount,
          expense_date: expenseDate,
        })

      if (error) throw error

      setSuccess('Expense recorded successfully.')
      setCategory('Transport')
      setDescription('')
      setAmount('')
      setExpenseDate(getToday())

      await loadExpenses()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not record expense.'
      )
    } finally {
      setSaving(false)
    }
  }

  const filteredExpenses = expenses.filter((expense) => {
    const term = search.trim().toLowerCase()

    if (!term) return true

    return (
      expense.category.toLowerCase().includes(term) ||
      (expense.description || '').toLowerCase().includes(term)
    )
  })

  const totalExpenses = expenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0
  )

  const todayExpenses = expenses
    .filter((expense) => expense.expense_date === getToday())
    .reduce((sum, expense) => sum + Number(expense.amount), 0)

  const categoryTotals = expenses.reduce<Record<string, number>>(
    (totals, expense) => {
      totals[expense.category] =
        (totals[expense.category] || 0) +
        Number(expense.amount)

      return totals
    },
    {}
  )

  if (loading) {
    return <div className="inventory-loading">Loading expenses...</div>
  }

  return (
    <div className="inventory-page">
      <div className="inventory-heading">
        <div>
          <h2>Expenses Management</h2>
          <p>Record and monitor your business expenses.</p>
        </div>
      </div>

      {error && (
        <div className="inventory-message error">{error}</div>
      )}

      {success && (
        <div className="inventory-message success">{success}</div>
      )}

      <section className="inventory-summary">
        <div className="inventory-summary-card">
          <span>Total Expenses</span>
          <strong>{formatMoney(totalExpenses)}</strong>
        </div>

        <div className="inventory-summary-card">
          <span>Today's Expenses</span>
          <strong>{formatMoney(todayExpenses)}</strong>
        </div>

        <div className="inventory-summary-card">
          <span>Expense Records</span>
          <strong>{expenses.length.toLocaleString()}</strong>
        </div>
      </section>

      <section className="inventory-panel">
        <h3>Record New Expense</h3>

        <div className="inventory-form">
          <label>
            Expense Category *
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label>
            Amount ({currency}) *
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Enter amount"
            />
          </label>

          <label>
            Expense Date *
            <input
              type="date"
              value={expenseDate}
              max={getToday()}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
          </label>

          <label>
            Description
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what the expense was for"
            />
          </label>
        </div>

        <div className="inventory-actions">
          <button onClick={recordExpense} disabled={saving}>
            {saving ? 'Recording...' : 'Record Expense'}
          </button>
        </div>
      </section>

      <section className="inventory-panel">
        <h3>Expenses by Category</h3>

        {Object.keys(categoryTotals).length === 0 ? (
          <p>No expense records available.</p>
        ) : (
          <div className="inventory-table-wrap">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Total Amount</th>
                </tr>
              </thead>

              <tbody>
                {Object.entries(categoryTotals)
                  .sort((a, b) => b[1] - a[1])
                  .map(([item, total]) => (
                    <tr key={item}>
                      <td>{item}</td>
                      <td>{formatMoney(total)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="inventory-panel">
        <div className="inventory-table-heading">
          <h3>Expense History</h3>

          <input
            className="inventory-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search expenses..."
          />
        </div>

        <div className="inventory-table-wrap">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Category</th>
                <th>Description</th>
                <th>Amount</th>
              </tr>
            </thead>

            <tbody>
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={4} className="inventory-empty">
                    No expenses found.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((expense) => (
                  <tr key={expense.id}>
                    <td>
                      {new Date(
                        `${expense.expense_date}T00:00:00`
                      ).toLocaleDateString()}
                    </td>
                    <td>{expense.category}</td>
                    <td>{expense.description || '-'}</td>
                    <td>
                      {formatMoney(Number(expense.amount))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

export default Expenses
