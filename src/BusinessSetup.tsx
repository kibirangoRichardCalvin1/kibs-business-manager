
import { useState } from 'react'
import { supabase } from './supabase'

type BusinessSetupProps = {
  onComplete: () => void
}

function BusinessSetup({ onComplete }: BusinessSetupProps) {
  const [name, setName] = useState('')
  const [businessType, setBusinessType] = useState('Retail Shop')
  const [currency, setCurrency] = useState('UGX')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const handleSubmit = async () => {
    setMessage('')

    if (!name.trim() || !businessType) {
      setMessage('Please enter your business name and category.')
      return
    }

    if (!['Retail Shop', 'Wholesale'].includes(businessType)) {
      setMessage('Please select a valid business category.')
      return
    }

    if (!['UGX', 'USD', 'KES', 'TZS'].includes(currency)) {
      setMessage('Please select a valid currency.')
      return
    }

    setLoading(true)

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError) throw userError
      if (!user) throw new Error('Please log in again.')

      const { error } = await supabase
        .from('businesses')
        .insert({
          owner_id: user.id,
          name: name.trim(),
          business_type: businessType,
          currency,
        })

      if (error) {
        if (
          error.code === '23505' ||
          error.message.toLowerCase().includes('duplicate')
        ) {
          throw new Error(
            'This account already has a registered business. Please sign in to manage it.'
          )
        }

        throw error
      }

      onComplete()
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Could not register your business. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card business-setup-card">
        <div className="auth-brand">
          <div className="auth-logo">K</div>
          <h1>Kibs Business Manager</h1>
          <p>Register your business to get started.</p>
        </div>

        <h2>Business Registration</h2>

        <label>Business Name</label>
        <input
          type="text"
          placeholder="Enter your business name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={loading}
        />

        <label>Business Category</label>
        <select
          value={businessType}
          onChange={(e) => setBusinessType(e.target.value)}
          disabled={loading}
        >
          <option value="Retail Shop">Retail Shop</option>
          <option value="Wholesale">Wholesale</option>
        </select>

        <label>Business Currency</label>
        <select
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          disabled={loading}
        >
          <option value="UGX">UGX - Ugandan Shilling</option>
          <option value="USD">USD - US Dollar</option>
          <option value="KES">KES - Kenyan Shilling</option>
          <option value="TZS">TZS - Tanzanian Shilling</option>
        </select>

        <button onClick={handleSubmit} disabled={loading}>
          {loading ? 'Registering...' : 'Register Business'}
        </button>

        {message && (
          <p className="auth-message">{message}</p>
        )}
      </div>
    </div>
  )
}

export default BusinessSetup
