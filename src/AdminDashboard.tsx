
import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import './styles/AdminDashboard.css'

type AdminStats = {
  total_users: number
  total_businesses: number
  retail_shops: number
  wholesalers: number
}

type AdminUser = {
  id: string
  email: string | null
  full_name: string | null
  created_at: string
}

type AdminBusiness = {
  id: string
  name: string
  business_type: string | null
  currency: string
  owner_id: string
  owner_email: string | null
  created_at: string
}

type ManagementData = {
  users: AdminUser[]
  businesses: AdminBusiness[]
}

type ManagementTab = 'users' | 'businesses'

function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats>({
    total_users: 0,
    total_businesses: 0,
    retail_shops: 0,
    wholesalers: 0,
  })

  const [management, setManagement] = useState<ManagementData>({
    users: [],
    businesses: [],
  })

  const [loading, setLoading] = useState(true)
  const [managementLoading, setManagementLoading] = useState(false)
  const [error, setError] = useState('')
  const [managementError, setManagementError] = useState('')

  const [activeTab, setActiveTab] =
    useState<ManagementTab>('businesses')

  const [search, setSearch] = useState('')
  const [businessFilter, setBusinessFilter] = useState('All')

  const loadStats = async () => {
    setLoading(true)
    setError('')

    const { data, error } = await supabase.rpc(
      'get_admin_dashboard_stats'
    )

    if (error) {
      setError(error.message)
    } else if (data) {
      setStats(data as AdminStats)
    }

    setLoading(false)
  }

  const loadManagement = async () => {
    setManagementLoading(true)
    setManagementError('')

    const { data, error } = await supabase.rpc(
      'get_admin_management_data'
    )

    if (error) {
      setManagementError(error.message)
    } else if (data) {
      setManagement(data as ManagementData)
    }

    setManagementLoading(false)
  }

  const refreshAll = async () => {
    await Promise.all([loadStats(), loadManagement()])
  }

  useEffect(() => {
    refreshAll()
  }, [])

  const filteredBusinesses = useMemo(() => {
    return management.businesses.filter((business) => {
      const matchesSearch =
        business.name.toLowerCase().includes(search.toLowerCase()) ||
        (business.owner_email || '')
          .toLowerCase()
          .includes(search.toLowerCase())

      const matchesType =
        businessFilter === 'All' ||
        business.business_type === businessFilter

      return matchesSearch && matchesType
    })
  }, [management.businesses, search, businessFilter])

  const filteredUsers = useMemo(() => {
    return management.users.filter((user) => {
      const fullName = user.full_name || ''
      const email = user.email || ''

      return (
        fullName.toLowerCase().includes(search.toLowerCase()) ||
        email.toLowerCase().includes(search.toLowerCase())
      )
    })
  }, [management.users, search])

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <h1>KIBS TECH HUB</h1>
          <p>Platform Administration</p>
        </div>

        <button onClick={signOut} className="admin-logout">
          Sign Out
        </button>
      </header>

      <main className="admin-content">
        <section className="admin-welcome">
          <div>
            <h2>Administrator Dashboard</h2>
            <p>
              Monitor and manage Kibs Business Manager platform activity.
            </p>
          </div>

          <button onClick={refreshAll} disabled={loading || managementLoading}>
            {loading || managementLoading ? 'Loading...' : '↻ Refresh'}
          </button>
        </section>

        {error && (
          <div className="admin-error">
            Could not load statistics: {error}
          </div>
        )}

        <section className="admin-stats-grid">
          <div className="admin-stat-card">
            <span>Registered Users</span>
            <strong>{loading ? '...' : stats.total_users}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Total Businesses</span>
            <strong>{loading ? '...' : stats.total_businesses}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Retail Shops</span>
            <strong>{loading ? '...' : stats.retail_shops}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Wholesalers</span>
            <strong>{loading ? '...' : stats.wholesalers}</strong>
          </div>
        </section>

        <section className="admin-management">
          <div className="admin-management-heading">
            <div>
              <h2>Platform Management</h2>
              <p>View registered accounts and businesses.</p>
            </div>
          </div>

          <div className="admin-tabs">
            <button
              className={activeTab === 'businesses' ? 'active' : ''}
              onClick={() => {
                setActiveTab('businesses')
                setSearch('')
              }}
            >
              Businesses ({management.businesses.length})
            </button>

            <button
              className={activeTab === 'users' ? 'active' : ''}
              onClick={() => {
                setActiveTab('users')
                setSearch('')
              }}
            >
              Users ({management.users.length})
            </button>
          </div>

          <div className="admin-filters">
            <input
              type="search"
              placeholder={
                activeTab === 'businesses'
                  ? 'Search business or owner email...'
                  : 'Search name or email...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {activeTab === 'businesses' && (
              <select
                value={businessFilter}
                onChange={(e) => setBusinessFilter(e.target.value)}
              >
                <option value="All">All business types</option>
                <option value="Retail Shop">Retail Shop</option>
                <option value="Wholesale">Wholesale</option>
              </select>
            )}
          </div>

          {managementError && (
            <div className="admin-error">
              Could not load management data: {managementError}
            </div>
          )}

          {managementLoading ? (
            <p className="admin-empty">Loading management records...</p>
          ) : activeTab === 'businesses' ? (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Business</th>
                    <th>Type</th>
                    <th>Owner Email</th>
                    <th>Currency</th>
                    <th>Registered</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredBusinesses.map((business) => (
                    <tr key={business.id}>
                      <td><strong>{business.name}</strong></td>
                      <td>
                        <span className="admin-type">
                          {business.business_type || 'Not specified'}
                        </span>
                      </td>
                      <td>{business.owner_email || 'Unavailable'}</td>
                      <td>{business.currency}</td>
                      <td>{formatDate(business.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredBusinesses.length === 0 && (
                <p className="admin-empty">
                  No matching businesses found.
                </p>
              )}
            </div>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Email Address</th>
                    <th>Registered</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id}>
                      <td><strong>{user.full_name || 'Not provided'}</strong></td>
                      <td>{user.email || 'Unavailable'}</td>
                      <td>{formatDate(user.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredUsers.length === 0 && (
                <p className="admin-empty">
                  No matching users found.
                </p>
              )}
            </div>
          )}
        </section>

        <section className="admin-information">
          <h2>Platform Information</h2>
          <p><strong>Product:</strong> Kibs Business Manager</p>
          <p><strong>Developer:</strong> Kibs Tech Hub</p>
          <p><strong>Pricing:</strong> Free forever</p>
          <p><strong>Supported businesses:</strong> Retail Shop and Wholesale</p>
        </section>
      </main>
    </div>
  )
}

export default AdminDashboard
