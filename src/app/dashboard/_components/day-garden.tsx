// The Day Garden (web): the day drawn as a small garden, same idea as the phone app.
// Each finished task grows a plant, each open task is a seed, each journal entry today grows a
// flower and the day's anchor note grows a tree. The sun climbs as tasks get done.

type GardenTask = { id: number; status: string };

const FLOWER_COLORS = ["#F2786B", "#9B7BD8", "#F29E4C", "#E86FA0"];
const PLANT_HEIGHTS = [70, 84, 62, 90, 74, 66, 80, 72, 86, 68];
const MAX_BED = 16;

function Plant({ height }: { height: number }) {
  return (
    <svg aria-hidden="true" width="30" height={height} viewBox="0 0 30 90" preserveAspectRatio="xMidYMax meet" className="garden-grow">
      <path d="M15 90V22" stroke="#2F7A4A" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="8" cy="52" rx="8" ry="4.5" fill="#3E9B5F" transform="rotate(-30 8 52)" />
      <ellipse cx="22" cy="40" rx="8" ry="4.5" fill="#3E9B5F" transform="rotate(30 22 40)" />
      <ellipse cx="9" cy="28" rx="7" ry="4" fill="#57B374" transform="rotate(-30 9 28)" />
      <circle cx="15" cy="18" r="5" fill="#57B374" />
    </svg>
  );
}

function Seed() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22">
      <path d="M11 22v-9" stroke="#8FBF7A" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="7" cy="12" rx="4" ry="2.4" fill="#8FBF7A" />
      <ellipse cx="15" cy="11" rx="4" ry="2.4" fill="#8FBF7A" />
    </svg>
  );
}

function Flower({ color }: { color: string }) {
  return (
    <svg aria-hidden="true" width="28" height="64" viewBox="0 0 28 64" className="garden-grow">
      <path d="M14 64V20" stroke="#2F7A4A" strokeWidth="2.5" />
      {[
        [14, 8],
        [6, 16],
        [22, 16],
        [9, 25],
        [19, 25],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill={color} />
      ))}
      <circle cx="14" cy="17" r="5" fill="#F7C548" />
    </svg>
  );
}

function Tree() {
  return (
    <svg aria-hidden="true" width="44" height="110" viewBox="0 0 44 110" className="garden-grow">
      <rect x="19" y="60" width="6" height="50" rx="3" fill="#5B3B26" />
      <circle cx="22" cy="40" r="22" fill="#2F7A4A" />
      <circle cx="12" cy="52" r="12" fill="#3E9B5F" />
      <circle cx="32" cy="52" r="12" fill="#3E9B5F" />
    </svg>
  );
}

export function DayGarden({
  tasks,
  journalCount,
  hasAnchor,
  mood,
  dateLabel,
}: {
  tasks: GardenTask[];
  journalCount: number;
  hasAnchor: boolean;
  mood: number | null;
  dateLabel: string;
}) {
  const counted = tasks.filter((task) => task.status !== "skipped");
  const grown = counted.filter((task) => task.status === "done").length;
  const progress = counted.length === 0 ? 0 : grown / counted.length;
  const gloomy = mood !== null && mood <= 3;

  const growth = counted
    .map((task, index) => ({ key: `t${task.id}`, done: task.status === "done", height: PLANT_HEIGHTS[index % PLANT_HEIGHTS.length] }))
    .sort((a, b) => Number(b.done) - Number(a.done));
  const flowers = Array.from({ length: Math.min(journalCount, 4) }, (_, index) => FLOWER_COLORS[index % FLOWER_COLORS.length]);
  const room = Math.max(MAX_BED - flowers.length - (hasAnchor ? 1 : 0), 0);
  const shown = growth.slice(0, room);
  const step = flowers.length ? Math.max(1, Math.floor(shown.length / (flowers.length + 1))) : 0;
  const bed: React.ReactNode[] = hasAnchor ? [<Tree key="anchor" />] : [];
  const queue = [...flowers];

  shown.forEach((item, index) => {
    bed.push(item.done ? <Plant key={item.key} height={item.height} /> : <Seed key={item.key} />);
    if (step && (index + 1) % step === 0 && queue.length) bed.push(<Flower key={`f${index}`} color={queue.shift() as string} />);
  });
  queue.forEach((color, index) => bed.push(<Flower key={`fl${index}`} color={color} />));

  const flowerLine =
    journalCount === 0
      ? "No flowers yet. A journal entry grows one."
      : `${journalCount} ${journalCount === 1 ? "flower" : "flowers"} from your journal`;

  return (
    <section
      aria-label={`Today's garden: ${grown} of ${counted.length} tasks grown. ${flowerLine}.`}
      className="relative min-h-[300px] overflow-hidden rounded-[1.5rem] border border-emerald-950/10"
      style={{ background: gloomy ? "var(--tn-garden-sky-gloomy)" : "var(--tn-garden-sky)" }}
    >
      <div
        aria-hidden="true"
        className="absolute right-[8%] h-[52px] w-[52px] rounded-full transition-[top] duration-700 motion-reduce:transition-none"
        style={{ top: `${Math.round(130 - progress * 90)}px`, background: "#F7C548", boxShadow: "0 0 0 12px rgba(247,197,72,0.25)", opacity: gloomy ? 0.5 : 1 }}
      />
      <div aria-hidden="true" className="absolute left-[6%] top-[120px] h-[22px] w-[74px] rounded-full bg-white/85" />
      <div aria-hidden="true" className="absolute left-[calc(6%+34px)] top-[108px] h-[26px] w-[44px] rounded-full bg-white/85" />

      <div className="relative px-6 pt-5">
        <p className="text-sm text-stone-700">{dateLabel}</p>
        <p className="mt-2 font-[family:var(--font-display)] text-5xl font-bold leading-none text-stone-900">
          {grown}
          <span className="text-xl font-medium text-stone-700">
            {counted.length ? ` of ${counted.length} grown` : " seeds planted today"}
          </span>
        </p>
        <p className="mt-2 text-sm text-stone-700">{flowerLine}</p>
      </div>

      <div aria-hidden="true" className="absolute inset-x-[-20px] bottom-0 h-[66px] rounded-t-[50%] bg-[#7A5236]" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[30px] bg-[#5E3F2B]" />
      <div aria-hidden="true" className="absolute inset-x-3 bottom-[42px] flex h-[120px] items-end justify-evenly">
        {bed.map((node, index) => (
          // Narrow screens show the first ten; wider ones show the whole bed.
          <span key={index} className={index >= 10 ? "hidden sm:flex" : "flex"}>
            {node}
          </span>
        ))}
      </div>
    </section>
  );
}
