import { describe, expect, it } from 'vitest'
import { cleanProductName, pickObf } from './photos'

const img = (n: number) => `https://images.openbeautyfacts.org/images/products/${n}/front_fr.3.400.jpg`

describe('foto da Open Beauty Facts', () => {
  it('pulisce formato e confezione dal nome', () => {
    expect(cleanProductName('Sauvage Eau de Toilette 100 ml spray')).toBe('Sauvage')
  })
  it('sceglie lo stesso profumo e scarta le varianti', () => {
    const products = [
      { product_name: 'Sauvage Elixir 60ml', brands: 'Dior', image_front_url: img(1) },
      { product_name: 'Sauvage Eau de Toilette 100 ml', brands: 'Dior,Christian Dior', image_front_url: img(2) },
    ]
    expect(pickObf('Sauvage Elixir', 'Dior', products)).toBe(img(1))
    expect(pickObf('Sauvage', 'Dior', products)).toBe(img(2))
  })
  it('niente foto se marca o nome non tornano', () => {
    const products = [{ product_name: 'Bleu de Chanel', brands: 'Chanel', image_front_url: img(3) }]
    expect(pickObf('Sauvage', 'Dior', products)).toBeNull()
    expect(pickObf('Allure Homme Sport', 'Chanel', products)).toBeNull()
  })
})
