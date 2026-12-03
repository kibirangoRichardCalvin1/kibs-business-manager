import './styles/LandingPage.css'
type LandingPageProps = {
  onLogin: () => void
  onRegister: () => void
}

function LandingPage({ onLogin, onRegister }: LandingPageProps) {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-brand">
          <div className="landing-logo">K</div>
          <div>
            <h2>KIBS</h2>
            <span>BUSINESS MANAGER</span>
          </div>
        </div>

        <nav className="landing-nav">
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </nav>

        <div className="landing-header-actions">
          <button className="landing-login" onClick={onLogin}>
            Login
          </button>
          <button className="landing-register" onClick={onRegister}>
            Get Started
          </button>
        </div>
      </header>

      <main>
        <section className="landing-hero" id="home">
          <div className="landing-hero-content">
            <span className="landing-tag">
              BUSINESS MANAGEMENT MADE SIMPLE
            </span>

            <h1>
              Manage your business.
              <br />
              <span>Grow with confidence.</span>
            </h1>

            <p>
              Take control of your sales, inventory, purchases,
              expenses and debts using one simple business management
              platform.
            </p>

            <div className="landing-hero-actions">
              <button onClick={onRegister}>
                Get Started — It's Free
              </button>
              <button className="secondary" onClick={onLogin}>
                Sign In
              </button>
            </div>

            <div className="landing-free-note">
              <span>✓</span> Free forever. No subscription fees.
            </div>
          </div>

          <div className="landing-preview">
            <div className="preview-top">
              <div>
                <span>BUSINESS OVERVIEW</span>
                <h3>Your Business Dashboard</h3>
              </div>
              <div className="preview-indicator">LIVE VIEW</div>
            </div>

            <div className="preview-grid">
              <div className="preview-card">
                <span>Revenue</span>
                <strong>UGX —</strong>
              </div>
              <div className="preview-card">
                <span>Expenses</span>
                <strong>UGX —</strong>
              </div>
              <div className="preview-card">
                <span>Products</span>
                <strong>—</strong>
              </div>
              <div className="preview-card">
                <span>Outstanding Debts</span>
                <strong>UGX —</strong>
              </div>
            </div>

            <div className="preview-bottom">
              <div className="preview-chart">
                <span>Sales performance</span>
                <div className="preview-bars">
                  {[35, 65, 45, 85, 55, 95, 70].map((height, index) => (
                    <div
                      key={index}
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
              </div>
              <p>Your business information, organised in one place.</p>
            </div>
          </div>
        </section>

        <section className="landing-trust">
          <div>
            <strong>100% Free</strong>
            <span>No subscription charges</span>
          </div>
          <div>
            <strong>2 Business Types</strong>
            <span>Retail and wholesale</span>
          </div>
          <div>
            <strong>All-in-One</strong>
            <span>Essential business tools</span>
          </div>
        </section>

        <section className="landing-section" id="features">
          <div className="landing-section-heading">
            <span>WHAT YOU GET</span>
            <h2>Everything your business needs</h2>
            <p>
              Manage your daily business activities from one organised
              platform.
            </p>
          </div>

          <div className="landing-features-grid">
            {[
              {
                icon: '📊',
                title: 'Dashboard',
                description:
                  'Understand your business performance through financial summaries and business alerts.',
              },
              {
                icon: '🛒',
                title: 'Sales Management',
                description:
                  'Record sales, calculate totals and keep track of business transactions.',
              },
              {
                icon: '📦',
                title: 'Inventory',
                description:
                  'Monitor available stock, stock movements and low-stock products.',
              },
              {
                icon: '🚚',
                title: 'Purchases',
                description:
                  'Record stock purchases and keep your inventory updated.',
              },
              {
                icon: '💰',
                title: 'Expenses',
                description:
                  'Track business spending and understand where your money goes.',
              },
              {
                icon: '📒',
                title: 'Debt Management',
                description:
                  'Monitor outstanding customer debts and record payments.',
              },
              {
                icon: '📈',
                title: 'Reports',
                description:
                  'Review business performance and make informed decisions.',
              },
              {
                icon: '⚙️',
                title: 'Business Settings',
                description:
                  'Manage your business information and preferences.',
              },
            ].map((feature) => (
              <article className="landing-feature-card" key={feature.title}>
                <div className="feature-icon">{feature.icon}</div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-business-types">
          <div>
            <span>BUILT FOR YOUR BUSINESS</span>
            <h2>One platform. Two business types.</h2>
            <p>
              Whether you sell directly to customers or supply other
              businesses, Kibs Business Manager helps you organise
              your operations.
            </p>
          </div>

          <div className="business-type-card">
            <div>🏪</div>
            <h3>Retail Shops</h3>
            <p>
              Manage products, daily sales, stock, expenses and
              customer debts.
            </p>
          </div>

          <div className="business-type-card">
            <div>🏬</div>
            <h3>Wholesale Businesses</h3>
            <p>
              Organise bulk purchases, inventory, sales and business
              records.
            </p>
          </div>
        </section>

        <section className="landing-about" id="about">
          <div className="about-mark">KIBS</div>
          <div>
            <span>ABOUT THE DEVELOPERS</span>
            <h2>Technology built to solve real business problems.</h2>
            <p>
              Kibs Business Manager is developed by Kibs Tech Hub,
              with a focus on making practical technology accessible
              to businesses.
            </p>
            <p>
              Our goal is to build useful digital solutions that help
              individuals and organisations work smarter and grow.
            </p>
          </div>
        </section>

        <section className="landing-cta">
          <span>YOUR BUSINESS JOURNEY STARTS HERE</span>
          <h2>Take control of your business today.</h2>
          <p>
            Start organising your business operations with a platform
            designed for retailers and wholesalers.
          </p>
          <button onClick={onRegister}>Create Your Free Account</button>
          <small>Free forever. No subscription fees.</small>
        </section>
      </main>

      <footer className="landing-footer" id="contact">
        <div>
          <h2>KIBS BUSINESS MANAGER</h2>
          <p>Free forever. Built for business growth.</p>
          <small>Developed by Kibs Tech Hub.</small>
        </div>

        <div>
          <strong>Contact & Support</strong>
          <a href="mailto:kibs.echhub1@gmail.com">
            kibs.echhub1@gmail.com
          </a>
          <a
            href="https://www.youtube.com/@kibstechhub"
            target="_blank"
            rel="noreferrer"
          >
            YouTube — Kibs Tech Hub
          </a>
        </div>

        <div className="landing-copyright">
          © {new Date().getFullYear()} Kibs Tech Hub. All rights reserved.
        </div>
      </footer>
    </div>
  )
}

export default LandingPage
