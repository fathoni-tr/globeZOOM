import { inject } from '@vercel/analytics'
import { mount } from 'svelte'
import App from './App.svelte'
import './app.css'

// Vercel Web Analytics (cookieless page views). Dev mode logs to the console instead of sending.
inject({ mode: import.meta.env.DEV ? 'development' : 'production' })

export default mount(App, { target: document.getElementById('app')! })
