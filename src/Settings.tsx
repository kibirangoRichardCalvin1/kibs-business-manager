
import './styles/Settings.css'
import { useState } from 'react'
import { supabase } from './supabase'

type SettingsProps = {
  businessId: string
  businessName: string
  businessType: string
  currency: string
  onBusinessUpdated: () => void
}

function Settings({
  businessId,
  businessName,
  businessType,
  currency,
  onBusinessUpdated,
}: SettingsProps) {
  const [name, setName] = useState(businessName)
  const [type, setType] = useState(businessType)
  const [selectedCurrency, setSelectedCurrency] = useState(currency)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)

  const handleSave = async () => {
    setMessage('')
    setError(false)

    if (!name.trim() || !type || !selectedCurrency) {
      setMessage('Please complete all business information.')
      setError(true)
      return
    }

    setLoading(true)

    try {
      const { error: updateError } = await supabase
        .from('businesses')
        .update({
          name: name.trim(),
          business_type: type,
          currency: selectedCurrency,
        })
        .eq('id', businessId)

      if (updateError) throw updateError

      setMessage('Business settings updated successfully.')
      onBusinessUpdated()
    } catch (err) {
      setError(true)
      setMessage(
        err instanceof Error
          ? err.message
          : 'Could not update business settings.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleSignOut = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to sign out?'
    )

    if (!confirmed) return

    const { error } = await supabase.auth.signOut()

    if (error) {
      setError(true)
      setMessage(error.message)
    }
  }

  return (
    <div className="settings-page">

      {/* HEADER */}
      <div className="settings-heading">
        <div>
          <h2>Settings</h2>
          <p>
            Manage your business information and preferences.
          </p>
        </div>
      </div>

      {/* BUSINESS INFORMATION */}
      <section className="settings-panel">
        <h3>Business Information</h3>

        <div className="settings-form">

          <label htmlFor="business-name">
            Business Name
          </label>

          <input
            id="business-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter business name"
          />

          <label htmlFor="business-type">
            Business Type
          </label>

          <select
            id="business-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="Retail Shop">Retail Shop</option>
            <option value="Wholesale">Wholesale</option>
          </select>

          <label htmlFor="business-currency">
            Business Currency
          </label>

          <select
            id="business-currency"
            value={selectedCurrency}
            onChange={(e) => setSelectedCurrency(e.target.value)}
          >
            <option value="UGX">UGX - Ugandan Shilling</option>
            <option value="USD">USD - US Dollar</option>
            <option value="KES">KES - Kenyan Shilling</option>
            <option value="TZS">TZS - Tanzanian Shilling</option>
          </select>

          <div className="settings-save-area">
            <button
              className="settings-save-button"
              onClick={handleSave}
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Save Settings'}
            </button>
          </div>

          {message && (
            <p
              className={`settings-message ${
                error ? 'error' : 'success'
              }`}
            >
              {message}
            </p>
          )}

        </div>
      </section>

      {/* ACCOUNT */}
      <section className="settings-panel settings-account-panel">
        <h3>Account</h3>

        <p>
          Manage your Kibs Business Manager account.
          You can sign out securely when you finish using the application.
        </p>

        <button
          type="button"
          className="settings-signout-button"
          onClick={handleSignOut}
        >
          Sign Out
        </button>
      </section>

      {/* BRAND FOOTER */}
      <div className="settings-footer">
        <strong>KIBS BUSINESS MANAGER</strong>
        <span>Dream. Build. Innovate.</span>
      </div>

    </div>
  )
}

export default Settings
