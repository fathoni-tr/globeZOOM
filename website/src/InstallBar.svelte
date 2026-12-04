<script lang="ts">
  /**
   * Install command with a copy button, plus links to the source repo, the author's GitHub
   * profile and a Star button (with the live star count when GitHub's API answers).
   * Starring itself happens on GitHub: a static page can't star for a signed-in user.
   */
  let { command, repo }: { command: string; repo: string } = $props()

  const owner = $derived(repo.split('/')[0])
  const repoUrl = $derived(`https://github.com/${repo}`)
  const ownerUrl = $derived(`https://github.com/${owner}`)

  let copied = $state(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  /** Clipboard API needs a secure context; fall back to a hidden textarea elsewhere. */
  async function writeClipboard(text: string) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return
    }
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.append(area)
    area.select()
    document.execCommand('copy')
    area.remove()
  }

  async function copy() {
    try {
      await writeClipboard(command)
    } catch {
      return
    }
    copied = true
    clearTimeout(timer)
    timer = setTimeout(() => (copied = false), 1600)
  }

  let stars = $state<number | null>(null)
  $effect(() => {
    const ctrl = new AbortController()
    fetch(`https://api.github.com/repos/${repo}`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.stargazers_count === 'number') stars = d.stargazers_count
      })
      .catch(() => {})
    return () => {
      ctrl.abort()
      clearTimeout(timer)
    }
  })
</script>

<div class="bar">
  <div class="install">
    <code>{command}</code>
    <button
      type="button"
      class="copy"
      class:copied
      onclick={copy}
      aria-label={copied ? 'Copied' : `Copy ${command}`}
      title={copied ? 'Copied' : 'Copy'}
    >
      {#if copied}
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path
            d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"
          />
        </svg>
      {:else}
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path
            d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"
          />
          <path
            d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"
          />
        </svg>
      {/if}
    </button>
    <span class="sr-only" aria-live="polite">{copied ? 'Copied to clipboard' : ''}</span>
  </div>

  <nav class="links" aria-label="Project links">
    <a href={repoUrl} target="_blank" rel="noopener noreferrer" title="Source on GitHub">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path
          d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
        />
      </svg>
      GitHub
    </a>
    <a href={ownerUrl} target="_blank" rel="noopener noreferrer" title="{owner} on GitHub">
      <img src="{ownerUrl}.png?size=40" alt="" width="16" height="16" />
      @{owner}
    </a>
    <a
      class="star"
      href={repoUrl}
      target="_blank"
      rel="noopener noreferrer"
      title="Star {repo} on GitHub"
      aria-label={stars === null ? `Star ${repo} on GitHub` : `Star ${repo} on GitHub, ${stars} stars`}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path
          d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Zm0 2.445L6.615 5.5a.75.75 0 0 1-.564.41l-3.097.45 2.24 2.184a.75.75 0 0 1 .216.664l-.528 3.084 2.769-1.456a.75.75 0 0 1 .698 0l2.77 1.456-.53-3.084a.75.75 0 0 1 .216-.664l2.24-2.183-3.096-.45a.75.75 0 0 1-.564-.41L8 2.694Z"
        />
      </svg>
      Star
      {#if stars !== null}<span class="count">{stars}</span>{/if}
    </a>
  </nav>
</div>

<style>
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin: 0.5rem 0 2rem;
  }
  .install,
  .links a {
    display: inline-flex;
    align-items: center;
    height: 2.25rem;
    border: 1px solid var(--separator);
    border-radius: 0.5rem;
    background: var(--surface);
  }
  .install {
    gap: 0.25rem;
    padding: 0 0.25rem 0 0.75rem;
  }
  code {
    font-size: 0.875rem;
    white-space: nowrap;
  }
  .copy {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 0;
    border-radius: 0.375rem;
    background: none;
    color: var(--label-2);
    cursor: pointer;
    transition:
      color 150ms ease-out,
      background-color 150ms ease-out;
  }
  .copy:hover {
    color: var(--label);
    background: var(--separator);
  }
  .copy.copied {
    color: #30d158;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .links a {
    gap: 0.375rem;
    padding: 0 0.625rem;
    color: var(--label-2);
    font-size: 0.8125rem;
    text-decoration: none;
    transition:
      color 150ms ease-out,
      border-color 150ms ease-out;
  }
  .links a:hover {
    color: var(--label);
    border-color: #48484a;
  }
  .star:hover svg {
    color: #e3b341;
  }
  .copy:focus-visible,
  .links a:focus-visible {
    outline: 2px solid var(--label-2);
    outline-offset: 2px;
  }
  svg {
    flex: none;
    fill: currentColor;
    transition: color 150ms ease-out;
  }
  img {
    border-radius: 50%;
  }
  .count {
    margin-left: 0.125rem;
    padding-left: 0.5rem;
    border-left: 1px solid var(--separator);
    font-variant-numeric: tabular-nums;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  @media (prefers-reduced-motion: reduce) {
    .copy,
    .links a,
    svg {
      transition: none;
    }
  }
</style>
