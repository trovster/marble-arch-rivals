// Glass, swirls, spots, bands, chevrons, flecks and solid enamel.
type Design = [string, number, string, string, string]
export const marbles: Design[] = [
  ['Pea Souper', 0, '#acfce6', '#009f62', '#ffe936'],
  ['Drizzle', 0, '#8fe3ff', '#0059fa', '#ffffff'],
  ['Jellied Eel', 0, '#ffd2b3', '#f72940', '#ffb600'],
  ['Old Father Thames', 0, '#b3edff', '#0a2473', '#00cbd8'],
  ['Crown Jewel', 0, '#e9b3ff', '#9621ef', '#ffdf35'],
  ['Gin and Tonic', 0, '#fbffdb', '#7cca05', '#ffffff'],
  ['Chelsea Bun', 1, '#f9bc61', '#82300b', '#fff6c9'],
  ['Cuppa', 1, '#611f19', '#ed9144', '#ffeac0'],
  ['Marmalade', 1, '#ff6900', '#ffd213', '#fffae7'],
  ['Routemaster', 1, '#ec1227', '#8d0024', '#fff1b8'],
  ['Pearly King', 2, '#17347c', '#fcf4ff', '#72eafa'],
  ['Pearly Queen', 2, '#ff55a8', '#fff3ea', '#932b68'],
  ['Pigeon', 5, '#a2add1', '#27253a', '#6533a1'],
  ['Ladybird', 2, '#fe1427', '#190e25', '#190e25'],
  ['Bobby', 4, '#183589', '#ffee3b', '#fffcef'],
  ['Deckchair', 3, '#fff3d9', '#e82f33', '#1aadae'],
  ['Humbug', 4, '#201530', '#ffffff', '#f7f4ff'],
  ['Black Cab', 6, '#171427', '#000000', '#111827'],
]
export const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-')
