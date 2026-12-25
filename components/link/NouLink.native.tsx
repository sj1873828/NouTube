import { Href, Link } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { cssInterop } from 'nativewind'
import { type ComponentProps } from 'react'

// Link renders a Text; let className style it like any other Text.
cssInterop(Link, { className: 'style' })

type Props = Omit<ComponentProps<typeof Link>, 'href'> & { href: Href & string }

export const NouLink: React.FC<Props> = ({ href, ...rest }) => {
  return (
    <Link
      target="_blank"
      {...rest}
      href={href}
      onPress={async (event) => {
        event.preventDefault()
        try {
          await openBrowserAsync(href)
        } catch (error) {
          console.warn('Failed to open link', error)
        }
      }}
    />
  )
}
