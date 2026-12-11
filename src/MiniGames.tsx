import { useEffect, useState } from "react";
import { Chess, type Square } from "chess.js";

type GameChoice = "tic-tac-toe" | "connect-four" | "chess" | "reversi" | "rock-paper-scissors";
type Disc = "red" | "yellow" | null;
type ReversiDisc = "black" | "white" | null;
type RpsChoice = "rock" | "paper" | "scissors";

const gameChoices: { id: GameChoice; label: string; mark: string }[] = [
  { id: "tic-tac-toe", label: "Tic-Tac-Toe", mark: "XO" },
  { id: "connect-four", label: "Connect Four", mark: "4" },
  { id: "chess", label: "Chess", mark: "♞" },
  { id: "reversi", label: "Reversi", mark: "◉" },
  { id: "rock-paper-scissors", label: "Rock Paper Scissors", mark: "✊" },
];

const ticLines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const emptyConnectBoard = (): Disc[][] => Array.from({ length: 6 }, () => Array<Disc>(7).fill(null));
const emptyReversiBoard = (): ReversiDisc[][] => {
  const board = Array.from({ length: 8 }, () => Array<ReversiDisc>(8).fill(null));
  board[3][3] = "white";
  board[3][4] = "black";
  board[4][3] = "black";
  board[4][4] = "white";
  return board;
};

const reversiDirections = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

function getTicWinner(board: ("x" | "o" | null)[]) {
  const line = ticLines.find(([first, second, third]) => board[first] && board[first] === board[second] && board[first] === board[third]);
  return line ? board[line[0]] : null;
}

function getTicBotMove(board: ("x" | "o" | null)[]) {
  const score = (position: ("x" | "o" | null)[], turn: "x" | "o", depth: number): number => {
    const winner = getTicWinner(position);
    if (winner === "o") return 10 - depth;
    if (winner === "x") return depth - 10;
    if (position.every(Boolean)) return 0;
    const scores = position.flatMap((cell, index) => {
      if (cell) return [];
      const next = [...position];
      next[index] = turn;
      return [score(next, turn === "x" ? "o" : "x", depth + 1)];
    });
    return turn === "o" ? Math.max(...scores) : Math.min(...scores);
  };

  let bestIndex = -1;
  let bestScore = -Infinity;
  board.forEach((cell, index) => {
    if (cell) return;
    const next = [...board];
    next[index] = "o";
    const moveScore = score(next, "x", 0);
    if (moveScore > bestScore) {
      bestScore = moveScore;
      bestIndex = index;
    }
  });
  return bestIndex;
}

function getConnectWinner(board: Disc[][]): Disc {
  for (let row = 0; row < 6; row += 1) {
    for (let column = 0; column < 7; column += 1) {
      const disc = board[row][column];
      if (!disc) continue;
      for (const [rowStep, columnStep] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        if (Array.from({ length: 4 }).every((_, index) => {
          const nextRow = row + rowStep * index;
          const nextColumn = column + columnStep * index;
          return nextRow >= 0 && nextRow < 6 && nextColumn >= 0 && nextColumn < 7 && board[nextRow][nextColumn] === disc;
        })) return disc;
      }
    }
  }
  return null;
}

function getConnectBotColumn(board: Disc[][]): number {
  const canDrop = (column: number) => !board[0][column];
  const simulate = (column: number, disc: Exclude<Disc, null>) => {
    const next = board.map((row) => [...row]);
    const row = [...next].reverse().findIndex((line) => !line[column]);
    if (row !== -1) next[5 - row][column] = disc;
    return next;
  };
  const columns = [3, 2, 4, 1, 5, 0, 6].filter(canDrop);
  return columns.find((column) => getConnectWinner(simulate(column, "yellow")) === "yellow")
    ?? columns.find((column) => getConnectWinner(simulate(column, "red")) === "red")
    ?? columns[0] ?? -1;
}

function getReversiFlips(board: ReversiDisc[][], row: number, column: number, disc: Exclude<ReversiDisc, null>) {
  if (board[row][column]) return [];
  const opponent = disc === "black" ? "white" : "black";
  const flips: [number, number][] = [];
  for (const [rowStep, columnStep] of reversiDirections) {
    const line: [number, number][] = [];
    let nextRow = row + rowStep;
    let nextColumn = column + columnStep;
    while (nextRow >= 0 && nextRow < 8 && nextColumn >= 0 && nextColumn < 8 && board[nextRow][nextColumn] === opponent) {
      line.push([nextRow, nextColumn]);
      nextRow += rowStep;
      nextColumn += columnStep;
    }
    if (line.length && nextRow >= 0 && nextRow < 8 && nextColumn >= 0 && nextColumn < 8 && board[nextRow][nextColumn] === disc) flips.push(...line);
  }
  return flips;
}

function getReversiMoves(board: ReversiDisc[][], disc: Exclude<ReversiDisc, null>) {
  return board.flatMap((row, rowIndex) => row.flatMap((cell, columnIndex) =>
    !cell && getReversiFlips(board, rowIndex, columnIndex, disc).length ? [[rowIndex, columnIndex] as [number, number]] : [],
  ));
}

function makeReversiMove(board: ReversiDisc[][], row: number, column: number, disc: Exclude<ReversiDisc, null>) {
  const next = board.map((line) => [...line]);
  next[row][column] = disc;
  for (const [flipRow, flipColumn] of getReversiFlips(board, row, column, disc)) next[flipRow][flipColumn] = disc;
  return next;
}

function getRpsWinner(first: RpsChoice, second: RpsChoice) {
  if (first === second) return 0;
  return ({ rock: "scissors", paper: "rock", scissors: "paper" } as Record<RpsChoice, RpsChoice>)[first] === second ? 1 : 2;
}

function MiniGames() {
  const [activeGame, setActiveGame] = useState<GameChoice>("tic-tac-toe");
  const [playerNames, setPlayerNames] = useState(["Player 1", "Player 2"]);
  const [versusBot, setVersusBot] = useState(false);
  const [ticBoard, setTicBoard] = useState<("x" | "o" | null)[]>(Array(9).fill(null));
  const [ticTurn, setTicTurn] = useState<"x" | "o">("x");
  const [connectBoard, setConnectBoard] = useState<Disc[][]>(emptyConnectBoard);
  const [connectTurn, setConnectTurn] = useState<Exclude<Disc, null>>("red");
  const [chessFen, setChessFen] = useState(() => new Chess().fen());
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [reversiBoard, setReversiBoard] = useState<ReversiDisc[][]>(emptyReversiBoard);
  const [reversiTurn, setReversiTurn] = useState<Exclude<ReversiDisc, null>>("black");
  const [rpsChoices, setRpsChoices] = useState<[RpsChoice | null, RpsChoice | null]>([null, null]);
  const [rpsScore, setRpsScore] = useState([0, 0]);

  const chess = new Chess(chessFen);
  const ticWinner = getTicWinner(ticBoard);
  const connectWinner = getConnectWinner(connectBoard);
  const connectFull = connectBoard[0].every(Boolean);
  const chessFinished = chess.isGameOver();
  const legalTargets = selectedSquare ? chess.moves({ square: selectedSquare, verbose: true }).map((move) => move.to) : [];
  const reversiMoves = getReversiMoves(reversiBoard, reversiTurn);
  const reversiOtherMoves = getReversiMoves(reversiBoard, reversiTurn === "black" ? "white" : "black");
  const reversiCounts = reversiBoard.flat().reduce(([black, white], disc) => [black + Number(disc === "black"), white + Number(disc === "white")], [0, 0]);
  const reversiFinished = reversiMoves.length === 0 && reversiOtherMoves.length === 0;
  const rpsResult = rpsChoices[0] && rpsChoices[1] ? getRpsWinner(rpsChoices[0], rpsChoices[1]) : null;
  const nameFor = (index: number) => versusBot && index === 1 ? "Computer" : playerNames[index];

  useEffect(() => {
    if (!versusBot || activeGame !== "tic-tac-toe" || ticTurn !== "o" || ticWinner || ticBoard.every(Boolean)) return;
    const timer = window.setTimeout(() => {
      const move = getTicBotMove(ticBoard);
      if (move >= 0) setTicBoard((board) => board.map((mark, index) => index === move ? "o" : mark));
      setTicTurn("x");
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeGame, ticBoard, ticTurn, ticWinner, versusBot]);

  useEffect(() => {
    if (!versusBot || activeGame !== "connect-four" || connectTurn !== "yellow" || connectWinner || connectFull) return;
    const timer = window.setTimeout(() => {
      const column = getConnectBotColumn(connectBoard);
      if (column < 0) return;
      const rowFromBottom = [...connectBoard].reverse().findIndex((line) => !line[column]);
      const board = connectBoard.map((line) => [...line]);
      board[5 - rowFromBottom][column] = "yellow";
      setConnectBoard(board);
      setConnectTurn("red");
    }, 400);
    return () => window.clearTimeout(timer);
  }, [activeGame, connectBoard, connectFull, connectTurn, connectWinner, versusBot]);

  useEffect(() => {
    if (!versusBot || activeGame !== "chess" || chess.turn() !== "b" || chessFinished) return;
    const timer = window.setTimeout(() => {
      const engine = new Chess(chessFen);
      const moves = engine.moves({ verbose: true });
      const moveValues: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 20 };
      const rankedMoves = moves.map((move) => ({
        move,
        score: (move.captured ? moveValues[move.captured] : 0) + (move.san.includes("+") ? 1 : 0),
      }));
      const bestScore = Math.max(...rankedMoves.map(({ score }) => score));
      const choices = rankedMoves.filter(({ score }) => score === bestScore);
      const choice = choices[Math.floor(Math.random() * choices.length)]?.move;
      if (choice) {
        engine.move(choice);
        setChessFen(engine.fen());
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [activeGame, chessFen, chessFinished, versusBot]);

  useEffect(() => {
    if (activeGame !== "reversi" || reversiFinished || reversiMoves.length > 0) return;
    const nextTurn = reversiTurn === "black" ? "white" : "black";
    const timer = window.setTimeout(() => setReversiTurn(nextTurn), 400);
    return () => window.clearTimeout(timer);
  }, [activeGame, reversiFinished, reversiMoves.length, reversiTurn]);

  useEffect(() => {
    if (!versusBot || activeGame !== "reversi" || reversiTurn !== "white" || reversiFinished || !reversiMoves.length) return;
    const timer = window.setTimeout(() => {
      const move = reversiMoves
        .map(([row, column]) => ({ row, column, flips: getReversiFlips(reversiBoard, row, column, "white").length }))
        .sort((first, second) => (second.flips + (second.row % 7 === 0 && second.column % 7 === 0 ? 8 : 0)) - (first.flips + (first.row % 7 === 0 && first.column % 7 === 0 ? 8 : 0)))[0];
      if (!move) return;
      const board = makeReversiMove(reversiBoard, move.row, move.column, "white");
      setReversiBoard(board);
      setReversiTurn("black");
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activeGame, reversiBoard, reversiFinished, reversiMoves, reversiTurn, versusBot]);

  const resetGame = () => {
    if (activeGame === "tic-tac-toe") {
      setTicBoard(Array(9).fill(null));
      setTicTurn("x");
    } else if (activeGame === "connect-four") {
      setConnectBoard(emptyConnectBoard());
      setConnectTurn("red");
    } else if (activeGame === "chess") {
      setChessFen(new Chess().fen());
      setSelectedSquare(null);
    } else if (activeGame === "reversi") {
      setReversiBoard(emptyReversiBoard());
      setReversiTurn("black");
    } else {
      setRpsChoices([null, null]);
      setRpsScore([0, 0]);
    }
  };

  const playTicCell = (index: number) => {
    if (ticBoard[index] || ticWinner || ticBoard.every(Boolean)) return;
    setTicBoard((board) => board.map((mark, cell) => cell === index ? ticTurn : mark));
    setTicTurn((turn) => turn === "x" ? "o" : "x");
  };

  const playConnectColumn = (column: number) => {
    if (connectWinner || connectFull) return;
    const rowFromBottom = [...connectBoard].reverse().findIndex((line) => !line[column]);
    if (rowFromBottom === -1) return;
    const board = connectBoard.map((line) => [...line]);
    board[5 - rowFromBottom][column] = connectTurn;
    setConnectBoard(board);
    setConnectTurn((turn) => turn === "red" ? "yellow" : "red");
  };

  const playChessSquare = (square: Square) => {
    if (chessFinished) return;
    if (selectedSquare && legalTargets.includes(square)) {
      const nextGame = new Chess(chessFen);
      nextGame.move({ from: selectedSquare, to: square, promotion: "q" });
      setChessFen(nextGame.fen());
      setSelectedSquare(null);
      return;
    }
    const piece = chess.get(square);
    setSelectedSquare(piece?.color === chess.turn() ? square : null);
  };

  const playReversiSquare = (row: number, column: number) => {
    if (!getReversiFlips(reversiBoard, row, column, reversiTurn).length || reversiFinished || (versusBot && reversiTurn === "white")) return;
    setReversiBoard(makeReversiMove(reversiBoard, row, column, reversiTurn));
    setReversiTurn((turn) => turn === "black" ? "white" : "black");
  };

  const playRpsChoice = (choice: RpsChoice) => {
    if (rpsChoices[0] && rpsChoices[1]) return;
    if (rpsChoices[0]) {
      const nextChoices: [RpsChoice | null, RpsChoice | null] = [rpsChoices[0], choice];
      setRpsChoices(nextChoices);
      const winner = getRpsWinner(nextChoices[0] as RpsChoice, choice);
      if (winner) setRpsScore((score) => score.map((points, index) => points + Number(index + 1 === winner)));
      return;
    }
    if (versusBot) {
      const botChoices: RpsChoice[] = ["rock", "paper", "scissors"];
      const botChoice = botChoices[Math.floor(Math.random() * botChoices.length)];
      const nextChoices: [RpsChoice, RpsChoice] = [choice, botChoice];
      setRpsChoices(nextChoices);
      const winner = getRpsWinner(choice, botChoice);
      if (winner) setRpsScore((score) => score.map((points, index) => points + Number(index + 1 === winner)));
    } else {
      setRpsChoices([choice, null]);
    }
  };

  const playNextRpsRound = () => setRpsChoices([null, null]);

  const setPlayMode = (bot: boolean) => {
    if (bot === versusBot) return;
    setVersusBot(bot);
    resetGame();
  };

  const chessStatus = chess.isCheckmate()
    ? `${nameFor(chess.turn() === "w" ? 1 : 0)} wins by checkmate`
    : chess.isStalemate() ? "Draw by stalemate"
      : chess.isDraw() ? "The game is a draw"
        : `${nameFor(chess.turn() === "w" ? 0 : 1)} to move${versusBot && chess.turn() === "b" ? " · Thinking…" : chess.isCheck() ? " · Check" : ""}`;

  const reversiStatus = reversiFinished
    ? reversiCounts[0] === reversiCounts[1] ? "It's a draw!" : `${nameFor(reversiCounts[0] > reversiCounts[1] ? 0 : 1)} wins!`
    : `${nameFor(reversiTurn === "black" ? 0 : 1)}'s turn${versusBot && reversiTurn === "white" ? " · Thinking…" : reversiMoves.length ? "" : " · Passing"}`;

  const rpsPrompt = rpsResult === null
    ? rpsChoices[0] ? `${nameFor(1)}, pick your move` : `${nameFor(0)}, pick your move`
    : rpsResult === 0 ? "It's a tie!"
      : `${nameFor(rpsResult - 1)} wins the round!`;

  const chessSymbols: Record<string, string> = {
    wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙",
    bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟",
  };

  return (
    <section className="mini-games" aria-label="Pass-and-play mini games">
      <div className="mini-games-topline">
        <div>
          <p className="mini-games-kicker">PASS &amp; PLAY</p>
          <h2>Choose Game</h2>
        </div>
        <button className="mini-reset" type="button" onClick={resetGame}>↻ <span>New game</span></button>
      </div>

      <div className="mini-game-tabs" role="tablist" aria-label="Choose a mini game">
        {gameChoices.map((choice) => (
          <button
            className={`mini-game-tab${activeGame === choice.id ? " is-active" : ""}`}
            key={choice.id}
            type="button"
            role="tab"
            aria-selected={activeGame === choice.id}
            onClick={() => setActiveGame(choice.id)}
          >
            <span className="mini-game-mark" aria-hidden="true">{choice.mark}</span>{choice.label}
          </button>
        ))}
      </div>

      <div className="mini-mode-toggle" role="group" aria-label="Play mode">
        <button className={!versusBot ? "is-active" : ""} type="button" aria-pressed={!versusBot} onClick={() => setPlayMode(false)}>2 Players</button>
        <button className={versusBot ? "is-active" : ""} type="button" aria-pressed={versusBot} onClick={() => setPlayMode(true)}>Play Bot</button>
      </div>

      <div className="mini-player-names" aria-label="Player names">
        {playerNames.map((name, index) => (
          <div className={`mini-player-name player-${index + 1}`} key={index}>
            <span>{index === 0 ? (activeGame === "chess" ? "WHITE" : activeGame === "connect-four" ? "RED" : activeGame === "reversi" ? "BLACK" : "PLAYER 1") : (activeGame === "chess" ? "BLACK" : activeGame === "connect-four" ? "YELLOW" : activeGame === "reversi" ? "WHITE" : versusBot ? "OPPONENT" : "PLAYER 2")}</span>
            {versusBot && index === 1 ? <strong>Computer</strong> : (
              <input
                aria-label={`Player ${index + 1} name`}
                maxLength={18}
                value={name}
                onChange={(event) => setPlayerNames((names) => names.map((current, position) => position === index ? event.target.value : current))}
              />
            )}
          </div>
        ))}
      </div>

      {activeGame === "tic-tac-toe" && (
        <div className="mini-play-area">
          <p className="mini-turn" aria-live="polite">{ticWinner ? `${nameFor(ticWinner === "x" ? 0 : 1)} wins!` : ticBoard.every(Boolean) ? "It's a draw!" : `${nameFor(ticTurn === "x" ? 0 : 1)}'s turn${versusBot && ticTurn === "o" ? " · Thinking…" : ""}`}</p>
          <div className="tic-board" role="group" aria-label="Tic-tac-toe board">
            {ticBoard.map((mark, index) => (
              <button className={`tic-cell${mark ? ` mark-${mark}` : ""}`} type="button" key={index} aria-label={`Square ${index + 1}${mark ? `, ${mark.toUpperCase()}` : ", empty"}`} onClick={() => playTicCell(index)}>
                {mark === "x" ? "×" : mark === "o" ? "○" : ""}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeGame === "connect-four" && (
        <div className="mini-play-area">
          <p className="mini-turn" aria-live="polite">{connectWinner ? `${nameFor(connectWinner === "red" ? 0 : 1)} wins!` : connectFull ? "It's a draw!" : `${nameFor(connectTurn === "red" ? 0 : 1)}'s turn${versusBot && connectTurn === "yellow" ? " · Thinking…" : ""}`}</p>
          <div className="connect-board" role="group" aria-label="Connect Four board">
            {Array.from({ length: 7 }, (_, column) => (
              <button className="connect-column" type="button" key={column} aria-label={`Drop in column ${column + 1}`} onClick={() => playConnectColumn(column)}>
                {connectBoard.map((row, rowIndex) => <span className={`connect-cell${row[column] ? ` disc-${row[column]}` : ""}`} key={rowIndex} />)}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeGame === "chess" && (
        <div className="mini-play-area">
          <p className="mini-turn" aria-live="polite">{chessStatus}</p>
          <div className="chess-board" role="group" aria-label="Chess board">
            {chess.board().flatMap((row, rowIndex) => row.map((piece, columnIndex) => {
              const square = `${"abcdefgh"[columnIndex]}${8 - rowIndex}` as Square;
              const light = (rowIndex + columnIndex) % 2 === 0;
              const isSelected = selectedSquare === square;
              const isTarget = legalTargets.includes(square);
              return (
                <button className={`chess-square ${light ? "square-light" : "square-dark"}${isSelected ? " is-selected" : ""}${isTarget ? " is-target" : ""}`} type="button" key={square} aria-label={`${square}${piece ? ` ${piece.color === "w" ? "white" : "black"} ${piece.type}` : " empty"}`} onClick={() => playChessSquare(square)}>
                  {piece && <span className={`chess-piece ${piece.color === "w" ? "piece-white" : "piece-black"}`}>{chessSymbols[`${piece.color}${piece.type}`]}</span>}
                </button>
              );
            }))}
          </div>
          <p className="chess-note">Select a piece, then a highlighted square. Pawns promote to queens.</p>
        </div>
      )}

      {activeGame === "reversi" && (
        <div className="mini-play-area">
          <p className="mini-turn" aria-live="polite">{reversiStatus} <span className="reversi-score">Black {reversiCounts[0]} · White {reversiCounts[1]}</span></p>
          <div className="reversi-board" role="group" aria-label="Reversi board">
            {reversiBoard.flatMap((row, rowIndex) => row.map((disc, columnIndex) => {
              const isLegal = reversiMoves.some(([moveRow, moveColumn]) => moveRow === rowIndex && moveColumn === columnIndex);
              return (
                <button className={`reversi-square${isLegal ? " is-legal" : ""}`} type="button" key={`${rowIndex}-${columnIndex}`} aria-label={`Row ${rowIndex + 1}, column ${columnIndex + 1}${disc ? `, ${disc}` : isLegal ? ", legal move" : ", empty"}`} onClick={() => playReversiSquare(rowIndex, columnIndex)}>
                  {disc && <span className={`reversi-disc disc-${disc}`} />}
                </button>
              );
            }))}
          </div>
        </div>
      )}

      {activeGame === "rock-paper-scissors" && (
        <div className="mini-play-area rps-area">
          <p className="mini-turn" aria-live="polite">{rpsResult === null ? rpsPrompt : `${rpsPrompt} · Score ${rpsScore[0]}–${rpsScore[1]}`}</p>
          <div className="rps-choices" role="group" aria-label="Choose rock, paper, or scissors">
            {(["rock", "paper", "scissors"] as RpsChoice[]).map((choice) => (
              <button className="rps-choice" type="button" key={choice} disabled={rpsResult !== null} onClick={() => playRpsChoice(choice)}>
                <span aria-hidden="true">{{ rock: "✊", paper: "✋", scissors: "✌" }[choice]}</span>{choice}
              </button>
            ))}
          </div>
          {rpsChoices[0] && <p className="rps-reveal">{nameFor(0)}: {rpsChoices[0]}{rpsChoices[1] && <> · {nameFor(1)}: {rpsChoices[1]}</>}</p>}
          {rpsResult !== null && <button className="mini-reset rps-next" type="button" onClick={playNextRpsRound}>Next round <span aria-hidden="true">→</span></button>}
        </div>
      )}
    </section>
  );
}

export default MiniGames;