import { Sheet } from './Sheet.tsx'

const VALUES = [
  ['Ace', 11], ['7', 10], ['King', 4], ['Jack', 3], ['Queen', 2], ['6, 5, 4, 3', 0],
] as const

export function About({ onClose }: { onClose(): void }) {
  return (
    <Sheet title="Rules and about" onClose={onClose}>
      <h3>How to play</h3>
      <ul>
        <li>Win tricks to collect points. More than 60 of the 120 points wins the game.</li>
        <li>Play any card you like. You never have to follow suit.</li>
        <li>
          The higher card of the suit that was led takes the trick, but any trump beats every other
          suit. <em>Iturufu</em> means trump.
        </li>
        <li>After each trick both players draw a card. The winner draws first and leads next.</li>
        <li>The trump card under the stack is drawn last.</li>
      </ul>
      <table>
        <caption>Strongest card first</caption>
        <thead>
          <tr>
            <th scope="col">Card</th>
            <th scope="col">Points</th>
          </tr>
        </thead>
        <tbody>
          {VALUES.map(([name, value]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        The computer never sees your hand or the stack. It knows only what a person in its seat
        would know.
      </p>

      <h3>The game</h3>
      <p>
        Rwandans know this game as <em>amaturufu</em>, and many{' '}
        <a href="https://www.newtimes.co.rw/article/125999/News/rwandan-develops-digital-game-app/amp">
          grew up playing it
        </a>
        . Its roots are the subject of Alex de Voogt’s paper “The Rwandan appropriation of a
        Portuguese game: amaturufu and ibigurasha” (<cite>The Playing-Card</cite>, 2013).
      </p>

      <h3>The patterns</h3>
      <p>
        The table and cards are inspired by{' '}
        <a href="https://en.wikipedia.org/wiki/Imigongo">Imigongo</a>, a Rwandan art traditionally
        made by women. Ridges of cow dung and ash are shaped into spirals, diamonds and zigzags, then
        painted, often in black, white and red. Tradition credits it to Prince Kakira of Gisaka, in
        the east of the country. It was nearly lost in the 1994 genocide against the Tutsi, and
        women’s cooperatives such as{' '}
        <a href="https://www.atlasobscura.com/places/kakira-imigongo-cooperative">Kakira</a> brought
        it back.
      </p>
      <p>The patterns here were drawn for this game. They are not copies of any artist’s work.</p>
    </Sheet>
  )
}
