import { useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import './Sitemap.css'

const SITEMAP_TREE = [
  {
    id: 'home',
    label: 'Home',
    to: '/',
    children: [
      { label: 'Student Talent Showcase', to: '/' },
      { label: 'All Posts', to: '/category/All' },
      { label: 'Submit Your Work', to: '/submit' },
    ],
  },
  {
    id: 'categories',
    label: 'Categories',
    to: '/category/All',
    children: [
      { label: 'All Creations', to: '/category/All' },
      { label: 'Writing', to: '/category/Writing' },
      { label: 'Drawing', to: '/category/Drawing' },
      { label: 'Poetry', to: '/category/Poem' },
      { label: 'Song', to: '/category/Song' },
      { label: 'Instrumental', to: '/category/Instrumental' },
      { label: 'Dance', to: '/category/Dance' },
    ],
  },
  {
    id: 'blogs',
    label: 'Editorial Blogs',
    to: '/blogs',
    children: [
      { label: 'All Blogs', to: '/blogs' },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    to: '/profile',
    children: [
      { label: 'My Profile', to: '/profile' },
      { label: 'Edit Profile', to: '/profile/edit' },
      { label: 'Sign In', to: '/login' },
      { label: 'Create Account', to: '/signup' },
    ],
  },
  {
    id: 'about',
    label: 'About & Policies',
    to: '/about',
    children: [
      { label: 'About Academic Arc', to: '/about' },
      { label: 'Copyright & Privacy Policy', to: '/policy' },
      { label: 'Privacy Policy', to: '/privacy-policy' },
      { label: 'XML Sitemap', href: '/sitemap.xml', external: true },
    ],
  },
]

function Sitemap() {
  const [collapsed, setCollapsed] = useState({})

  const toggleSection = (id) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="sitemap-page">
      <Navbar theme="light" showLanguage={false} />

      <main className="sitemap-container">
        <div className="sitemap-top-row">
          <h1>Site Map</h1>
          <nav className="sitemap-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span>/</span>
            <span className="sitemap-breadcrumb-current">Site Map</span>
          </nav>
        </div>

        <div className="sitemap-card">
          <ul className="sitemap-tree">
            {SITEMAP_TREE.map((group) => {
              const isCollapsed = !!collapsed[group.id]
              return (
                <li key={group.id} className="sitemap-group-item">
                  <div className="sitemap-group-row">
                    <Link to={group.to} className="sitemap-group-link">
                      {group.label}
                    </Link>
                    {group.children?.length > 0 && (
                      <button
                        type="button"
                        className={`sitemap-toggle-btn ${isCollapsed ? 'is-collapsed' : ''}`}
                        onClick={() => toggleSection(group.id)}
                        aria-expanded={!isCollapsed}
                        aria-label={`Toggle ${group.label}`}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>
                    )}
                  </div>

                  {group.children?.length > 0 && !isCollapsed && (
                    <ul className="sitemap-subtree">
                      {group.children.map((item) => (
                        <li key={`${group.id}-${item.label}`} className="sitemap-sub-item">
                          {item.external ? (
                            <a
                              href={item.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="sitemap-sub-link"
                            >
                              {item.label}
                            </a>
                          ) : (
                            <Link to={item.to} className="sitemap-sub-link">
                              {item.label}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </main>
    </div>
  )
}

export default Sitemap
