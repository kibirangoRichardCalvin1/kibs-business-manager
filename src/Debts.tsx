import './styles/Debts.css'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

type Customer = {
  id: string
  name: string
  phone: string | null
  email: string | null
}

type Debt = {
  id: string
  business_id: string
  customer_id: string | null
  description: string
  amount: number
  due_date: string | null
  created_at: string
  customers?: Customer | null
}

type DebtPayment = {
  id: string
  debt_id: string
  amount: number
  payment_date: string
  notes: string | null
  created_at: string
}

type DebtsProps = {
  businessId: string
  currency: string
}

function getToday() {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function Debts({ businessId, currency }: DebtsProps) {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [debts, setDebts] = useState<Debt[]>([])
  const [payments, setPayments] = useState<DebtPayment[]>([])

  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')

  const [selectedCustomer, setSelectedCustomer] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState('')

  const [selectedDebt, setSelectedDebt] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(getToday())
  const [paymentNotes, setPaymentNotes] = useState('')

  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const formatMoney = (value: number) =>
    `${currency} ${value.toLocaleString()}`

  const getPaidAmount = (debtId: string) =>
    payments
      .filter((payment) => payment.debt_id === debtId)
      .reduce((sum, payment) => sum + Number(payment.amount), 0)

  const getBalance = (debt: Debt) =>
    Math.max(0, Number(debt.amount) - getPaidAmount(debt.id))

  const loadData = async () => {
    setLoading(true)
    setError('')

    try {
      const [customerResult, debtResult, paymentResult] =
        await Promise.all([
          supabase
            .from('customers')
            .select('id, name, phone, email')
            .eq('business_id', businessId)
            .order('name'),

          supabase
            .from('debts')
            .select('*, customers(id, name, phone, email)')
            .eq('business_id', businessId)
            .order('created_at', { ascending: false }),

          supabase
            .from('debt_payments')
            .select('*')
            .order('payment_date', { ascending: false })
            .order('created_at', { ascending: false }),
        ])

      if (customerResult.error) throw customerResult.error
      if (debtResult.error) throw debtResult.error
      if (paymentResult.error) throw paymentResult.error

      setCustomers((customerResult.data || []) as Customer[])
      setDebts((debtResult.data || []) as Debt[])
      setPayments((paymentResult.data || []) as DebtPayment[])
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load debt records.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [businessId])

  const registerCustomer = async () => {
    setError('')
    setSuccess('')

    if (!customerName.trim()) {
      setError('Enter the customer name.')
      return
    }

    setSaving(true)

    try {
      const { error } = await supabase.from('customers').insert({
        business_id: businessId,
        name: customerName.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
      })

      if (error) throw error

      setCustomerName('')
      setPhone('')
      setEmail('')
      setSuccess('Customer registered successfully.')

      await loadData()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not register customer.'
      )
    } finally {
      setSaving(false)
    }
  }

  const recordDebt = async () => {
    setError('')
    setSuccess('')

    const debtAmount = Number(amount)

    if (!selectedCustomer || !description.trim() || !amount) {
      setError('Select a customer and enter the description and amount.')
      return
    }

    if (!Number.isFinite(debtAmount) || debtAmount <= 0) {
      setError('Enter a valid debt amount greater than zero.')
      return
    }

    setSaving(true)

    try {
      const { error } = await supabase.from('debts').insert({
        business_id: businessId,
        customer_id: selectedCustomer,
        description: description.trim(),
        amount: debtAmount,
        due_date: dueDate || null,
      })

      if (error) throw error

      setSelectedCustomer('')
      setDescription('')
      setAmount('')
      setDueDate('')
      setSuccess('Debt recorded successfully.')

      await loadData()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not record debt.'
      )
    } finally {
      setSaving(false)
    }
  }

  const recordPayment = async () => {
    setError('')
    setSuccess('')

    const debt = debts.find((item) => item.id === selectedDebt)
    const paid = debt ? getPaidAmount(debt.id) : 0
    const balance = debt ? Number(debt.amount) - paid : 0
    const enteredAmount = Number(paymentAmount)

    if (!debt || !paymentAmount || !paymentDate) {
      setError('Select a debt and enter the payment amount and date.')
      return
    }

    if (!Number.isFinite(enteredAmount) || enteredAmount <= 0) {
      setError('Enter a valid payment amount greater than zero.')
      return
    }

    if (enteredAmount > balance) {
      setError(`Payment cannot exceed the outstanding balance of ${formatMoney(balance)}.`)
      return
    }

    setSaving(true)

    try {
      const { error } = await supabase.from('debt_payments').insert({
        debt_id: selectedDebt,
        amount: enteredAmount,
        payment_date: paymentDate,
        notes: paymentNotes.trim() || null,
      })

      if (error) throw error

      setSelectedDebt('')
      setPaymentAmount('')
      setPaymentDate(getToday())
      setPaymentNotes('')
      setSuccess('Payment recorded successfully.')

      await loadData()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not record payment.'
      )
    } finally {
      setSaving(false)
    }
  }

  const totalDebt = debts.reduce(
    (sum, debt) => sum + Number(debt.amount),
    0
  )

  const totalPaid = payments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0
  )

  const totalOutstanding = debts.reduce(
    (sum, debt) => sum + getBalance(debt),
    0
  )

  const outstandingDebts = debts.filter(
    (debt) => getBalance(debt) > 0
  )

  const filteredDebts = debts.filter((debt) => {
    const term = search.trim().toLowerCase()

    if (!term) return true

    return (
      (debt.customers?.name || '').toLowerCase().includes(term) ||
      debt.description.toLowerCase().includes(term)
    )
  })

  if (loading) {
    return <div className="inventory-loading">Loading debts...</div>
  }

  return (
    <div className="inventory-page">
      <div className="inventory-heading">
        <div>
          <h2>Debt Management</h2>
          <p>Manage customers, outstanding debts and payments.</p>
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
          <span>Total Debt Recorded</span>
          <strong>{formatMoney(totalDebt)}</strong>
        </div>

        <div className="inventory-summary-card">
          <span>Total Payments Received</span>
          <strong>{formatMoney(totalPaid)}</strong>
        </div>

        <div className="inventory-summary-card">
          <span>Outstanding Balance</span>
          <strong>{formatMoney(totalOutstanding)}</strong>
        </div>

        <div className="inventory-summary-card">
          <span>Registered Customers</span>
          <strong>{customers.length}</strong>
        </div>
      </section>

      <section className="inventory-panel">
        <h3>Register New Customer</h3>

        <div className="inventory-form">
          <label>
            Customer Name *
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Enter customer name"
            />
          </label>

          <label>
            Phone Number
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter phone number"
            />
          </label>

          <label>
            Email Address
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email"
            />
          </label>
        </div>

        <div className="inventory-actions">
          <button onClick={registerCustomer} disabled={saving}>
            {saving ? 'Saving...' : 'Register Customer'}
          </button>
        </div>
      </section>

      <section className="inventory-panel">
        <h3>Record New Debt</h3>

        {customers.length === 0 ? (
          <p>Register a customer before recording a debt.</p>
        ) : (
          <>
            <div className="inventory-form">
              <label>
                Select Customer *
                <select
                  value={selectedCustomer}
                  onChange={(e) => setSelectedCustomer(e.target.value)}
                >
                  <option value="">Choose customer</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Debt Description *
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Goods bought on credit"
                />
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
                Due Date
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </label>
            </div>

            <div className="inventory-actions">
              <button onClick={recordDebt} disabled={saving}>
                {saving ? 'Recording...' : 'Record Debt'}
              </button>
            </div>
          </>
        )}
      </section>

      <section className="inventory-panel">
        <h3>Receive Debt Payment</h3>

        {outstandingDebts.length === 0 ? (
          <p>There are currently no outstanding debts.</p>
        ) : (
          <>
            <div className="inventory-form">
              <label>
                Select Outstanding Debt *
                <select
                  value={selectedDebt}
                  onChange={(e) => {
                    setSelectedDebt(e.target.value)
                    setPaymentAmount('')
                  }}
                >
                  <option value="">Choose debt</option>
                  {outstandingDebts.map((debt) => (
                    <option key={debt.id} value={debt.id}>
                      {debt.customers?.name || 'Unknown customer'} —{' '}
                      {debt.description} — Balance:{' '}
                      {formatMoney(getBalance(debt))}
                    </option>
                  ))}
                </select>
              </label>

              {selectedDebt && (
                <label>
                  Outstanding Balance
                  <input
                    value={formatMoney(
                      getBalance(
                        debts.find((debt) => debt.id === selectedDebt)!
                      )
                    )}
                    readOnly
                  />
                </label>
              )}

              <label>
                Payment Amount ({currency}) *
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="Enter amount received"
                />
              </label>

              <label>
                Payment Date *
                <input
                  type="date"
                  value={paymentDate}
                  max={getToday()}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </label>

              <label>
                Payment Notes
                <input
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="Optional payment details"
                />
              </label>
            </div>

            <div className="inventory-actions">
              <button onClick={recordPayment} disabled={saving}>
                {saving ? 'Recording...' : 'Record Payment'}
              </button>
            </div>
          </>
        )}
      </section>

      <section className="inventory-panel">
        <div className="inventory-table-heading">
          <h3>Debt History</h3>

          <input
            className="inventory-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer or description..."
          />
        </div>

        <div className="inventory-table-wrap">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Description</th>
                <th>Original Debt</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Due Date</th>
              </tr>
            </thead>

            <tbody>
              {filteredDebts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="inventory-empty">
                    No debt records found.
                  </td>
                </tr>
              ) : (
                filteredDebts.map((debt) => (
                  <tr key={debt.id}>
                    <td>{debt.customers?.name || 'Unknown customer'}</td>
                    <td>{debt.description}</td>
                    <td>{formatMoney(Number(debt.amount))}</td>
                    <td>{formatMoney(getPaidAmount(debt.id))}</td>
                    <td>{formatMoney(getBalance(debt))}</td>
                    <td>
                      {debt.due_date
                        ? new Date(`${debt.due_date}T00:00:00`).toLocaleDateString()
                        : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="inventory-panel">
        <h3>Payment History</h3>

        <div className="inventory-table-wrap">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Customer</th>
                <th>Debt Description</th>
                <th>Payment Amount</th>
                <th>Notes</th>
              </tr>
            </thead>

            <tbody>
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="inventory-empty">
                    No payments recorded yet.
                  </td>
                </tr>
              ) : (
                payments.map((payment) => {
                  const debt = debts.find(
                    (item) => item.id === payment.debt_id
                  )

                  return (
                    <tr key={payment.id}>
                      <td>
                        {new Date(
                          `${payment.payment_date}T00:00:00`
                        ).toLocaleDateString()}
                      </td>
                      <td>
                        {debt?.customers?.name || 'Unknown customer'}
                      </td>
                      <td>{debt?.description || 'Unknown debt'}</td>
                      <td>{formatMoney(Number(payment.amount))}</td>
                      <td>{payment.notes || '-'}</td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

export default Debts
