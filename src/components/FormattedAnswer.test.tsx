import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FormattedAnswer } from './FormattedAnswer'

describe('formatted Gemini answers', () => {
  it('renders Markdown emphasis and numbered steps as styled semantic elements', () => {
    const markup = renderToStaticMarkup(createElement(FormattedAnswer, {
      text: '1. **Check the soil:** Water when dry.\n\n2. Let excess water drain.',
    }))

    expect(markup).toContain('<ol>')
    expect((markup.match(/<ol>/g) ?? [])).toHaveLength(1)
    expect(markup).toContain('<strong>Check the soil:</strong>')
    expect(markup).toContain('Let excess water drain.')
    expect(markup).not.toContain('**')
  })

  it('marks an active stream for assistive technology and shows its cursor', () => {
    const markup = renderToStaticMarkup(createElement(FormattedAnswer, {
      text: 'A partial answer',
      streaming: true,
    }))

    expect(markup).toContain('aria-busy="true"')
    expect(markup).toContain('streaming-cursor')
  })

  it('hides incomplete emphasis markers until the next stream chunk arrives', () => {
    const markup = renderToStaticMarkup(createElement(FormattedAnswer, {
      text: 'A partial **bold',
      streaming: true,
    }))

    expect(markup).not.toContain('**')
  })
})
