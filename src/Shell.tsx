import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { BrandMark, Icon } from './Icon'

export function Shell() {
  const { pathname } = useLocation()
  const inSession = pathname.startsWith('/session/')
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <div className={`app ${inSession ? 'in-session' : ''}`}>
      <header className="site-header">
        <Link to="/" className="brand" aria-label="Liftlog home"><BrandMark /><span>liftlog<span className="brand-dot">.</span></span></Link>
        <nav className="tabbar" aria-label="Main navigation">
          <NavLink to="/" end><Icon name="workouts" /><span>Workouts</span></NavLink>
          <NavLink to="/history"><Icon name="history" /><span>History</span></NavLink>
          <NavLink to="/exercises"><Icon name="exercises" /><span>Exercises</span></NavLink>
          <NavLink to="/profile"><Icon name="profile" /><span>Profile</span></NavLink>
        </nav>
        <span className="privacy-note"><Icon name="shield" /><span>On your device</span></span>
      </header>
      <Outlet />
    </div>
  )
}
