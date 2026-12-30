// Hand-crafted Puzzle Stages for SNAP RING (12 escalating one-tap logic challenges)
// Each stage defines:
//   id, title, maxMoves, parMoves (for 3 stars), board[6] (layers bottom->top), incomingQueue[rings]
//   color: 0..4, -1 = WILD, locked: true/false, bomb: true/false

const c = (color, extra = {}) => ({ color, locked: false, bomb: false, ...extra });

export const PUZZLE_STAGES = [
  {
    id: 1,
    title: "First Snap",
    hint: "Align the matching pairs to clear the core in 1 tap!",
    maxMoves: 2,
    parMoves: 1,
    board: [[c(0)], [c(0)], [c(1)], [c(1)], [c(2)], [c(2)]],
    rings: [
      { colors: [0, 0, 1, 1, 2, 2] },
      { colors: [0, 1, 2, 0, 1, 2] }
    ]
  },
  {
    id: 2,
    title: "Seam Bridge",
    hint: "Match across sector 5 → 0.",
    maxMoves: 2,
    parMoves: 1,
    board: [[c(0), c(0)], [c(1)], [c(1)], [c(2)], [c(2)], [c(0)]],
    rings: [
      { colors: [0, 1, 2, 0, 1, 2] },
      { colors: [0, 0, 1, 1, 2, 2] }
    ]
  },
  {
    id: 3,
    title: "Prism Key",
    hint: "Use the rainbow WILD arc to bridge both halves.",
    maxMoves: 2,
    parMoves: 1,
    board: [[c(3)], [c(3)], [c(1)], [c(1)], [c(2)], [c(2)]],
    rings: [
      { colors: [-1, 3, 1, 1, 2, 2] },
      { colors: [3, 1, 2, 3, 1, 2] }
    ]
  },
  {
    id: 4,
    title: "Double Layer",
    hint: "Drop the matching ring to trigger an inward collapse.",
    maxMoves: 3,
    parMoves: 2,
    board: [
      [c(0), c(1)],
      [c(0), c(1)],
      [c(2)],
      [c(2)],
      [c(3)],
      [c(3)]
    ],
    rings: [
      { colors: [1, 1, 2, 2, 3, 3] },
      { colors: [0, 0, 1, 1, 2, 2] },
      { colors: [0, 1, 2, 3, 0, 1] }
    ]
  },
  {
    id: 5,
    title: "Ice Breaker",
    hint: "Crack the locked arc first, then clear!",
    maxMoves: 3,
    parMoves: 2,
    board: [
      [c(0, { locked: true })],
      [c(0)],
      [c(1)],
      [c(1)],
      [c(2)],
      [c(2)]
    ],
    rings: [
      { colors: [0, 0, 1, 1, 2, 2] },
      { colors: [0, 0, 1, 1, 2, 2] },
      { colors: [0, 1, 2, 0, 1, 2] }
    ]
  },
  {
    id: 6,
    title: "Blast Radius",
    hint: "Match the Bomb Arc to sweep neighbors clean!",
    maxMoves: 2,
    parMoves: 1,
    board: [
      [c(4)],
      [c(4)],
      [c(1)],
      [c(2)],
      [c(2)],
      [c(3)]
    ],
    rings: [
      { colors: [4, 4, 1, 2, 2, 3], bombSector: 2 },
      { colors: [0, 1, 2, 3, 4, 0] }
    ]
  },
  {
    id: 7,
    title: "Mirror Spin",
    hint: "Stay sharp — the ring flips direction!",
    maxMoves: 3,
    parMoves: 2,
    board: [
      [c(1), c(0)],
      [c(1), c(0)],
      [c(2)],
      [c(2)],
      [c(3)],
      [c(3)]
    ],
    rings: [
      { colors: [0, 0, 2, 2, 3, 3], twist: "reverse" },
      { colors: [1, 1, 0, 0, 2, 2] },
      { colors: [1, 2, 3, 0, 1, 2] }
    ]
  },
  {
    id: 8,
    title: "Chain Vault",
    hint: "Crack two locks on one turn, then cascade.",
    maxMoves: 4,
    parMoves: 2,
    board: [
      [c(0, { locked: true })],
      [c(0)],
      [c(1, { locked: true })],
      [c(1)],
      [c(2)],
      [c(2)]
    ],
    rings: [
      { colors: [0, 0, 1, 1, 2, 2] },
      { colors: [0, -1, 1, 1, 2, 2] },
      { colors: [0, 1, 2, 0, 1, 2] },
      { colors: [0, 0, 1, 1, 2, 2] }
    ]
  },
  {
    id: 9,
    title: "Ghost Timing",
    hint: "Use the Ghost Preview to nail the invisible ring.",
    maxMoves: 3,
    parMoves: 2,
    board: [
      [c(2)],
      [c(2)],
      [c(3)],
      [c(3)],
      [c(4)],
      [c(4)]
    ],
    rings: [
      { colors: [2, 2, 3, 3, 4, 4], twist: "ghost" },
      { colors: [2, 3, 4, 2, 3, 4] },
      { colors: [2, 2, 3, 3, 4, 4] }
    ]
  },
  {
    id: 10,
    title: "Twin Bomb",
    hint: "Two bombs, one massive collapse.",
    maxMoves: 3,
    parMoves: 2,
    board: [
      [c(0), c(1)],
      [c(0), c(1)],
      [c(2)],
      [c(3), c(4)],
      [c(3), c(4)],
      [c(2)]
    ],
    rings: [
      { colors: [1, 1, 2, 4, 4, 2], bombSector: 0 },
      { colors: [0, 0, 3, 3, 2, 2], bombSector: 3 },
      { colors: [0, 1, 2, 3, 4, -1] }
    ]
  },
  {
    id: 11,
    title: "Trinity Core",
    hint: "Three stacked layers — line up the WILD bridge.",
    maxMoves: 4,
    parMoves: 3,
    board: [
      [c(0), c(1), c(2)],
      [c(0), c(1), c(2)],
      [c(3), c(3)],
      [c(4), c(4)],
      [c(1), c(1)],
      [c(0), c(0)]
    ],
    rings: [
      { colors: [2, 2, 3, 4, 1, 0] },
      { colors: [1, 1, -1, 4, 3, 0] },
      { colors: [0, 0, 1, 1, 2, 2] },
      { colors: [-1, 0, 1, 2, 3, 4] }
    ]
  },
  {
    id: 12,
    title: "Grandmaster Ring",
    hint: "Clear all locks, bombs, and the core to earn 3★!",
    maxMoves: 4,
    parMoves: 3,
    board: [
      [c(0, { locked: true }), c(2)],
      [c(0), c(2)],
      [c(1, { locked: true }), c(3)],
      [c(1), c(3)],
      [c(4, { locked: true }), c(0)],
      [c(4), c(0)]
    ],
    rings: [
      { colors: [2, 2, 3, 3, 0, 0], bombSector: 1 },
      { colors: [0, 0, 1, 1, 4, 4] },
      { colors: [-1, 0, -1, 1, -1, 4] },
      { colors: [0, 1, 2, 3, 4, -1] }
    ]
  }
];

export function clonePuzzleBoard(stage) {
  return stage.board.map((col) =>
    col.map((cell) => ({
      color: cell.color,
      locked: Boolean(cell.locked),
      bomb: Boolean(cell.bomb),
      curLayer: 0,
      curLayerVel: 0,
      scale: 1,
      flash: 0.3
    }))
  );
}
