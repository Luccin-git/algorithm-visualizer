"use client"

import { useState, useCallback, useRef, useEffect } from "react"
import {
  Play,
  Pause,
  RotateCcw,
  Shuffle,
  Search,
  BarChart3,
  GitMerge,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"

// ---- Types ----
type Algorithm = "bubble" | "quick" | "binary"

interface ArrayBar {
  value: number
  state: "default" | "comparing" | "swapping" | "sorted" | "found" | "searching" | "pivot"
}

// ---- Color map ----
const stateColors: Record<ArrayBar["state"], string> = {
  default: "bg-primary/60",
  comparing: "bg-chart-2",
  swapping: "bg-chart-5",
  sorted: "bg-primary",
  found: "bg-chart-2",
  searching: "bg-chart-5",
  pivot: "bg-chart-4",
}

function generateArray(size: number): ArrayBar[] {
  return Array.from({ length: size }, () => ({
    value: Math.floor(Math.random() * 90) + 10,
    state: "default" as const,
  }))
}

function generateInitialArray(size: number): ArrayBar[] {
  return Array.from({ length: size }, (_, i) => ({
    value: ((i * 17 + 29) % 90) + 10,
    state: "default" as const,
  }))
}

function generateSortedArray(size: number): ArrayBar[] {
  return Array.from({ length: size }, (_, i) => ({
    value: Math.floor(((i + 1) / size) * 90) + 10,
    state: "default" as const,
  }))
}

// ---- Algorithm Generators ----
type Step = ArrayBar[]

function* bubbleSortGen(arr: ArrayBar[]): Generator<Step> {
  const a = arr.map((b) => ({ ...b }))
  const n = a.length
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n - i - 1; j++) {
      a[j].state = "comparing"
      a[j + 1].state = "comparing"
      yield a.map((b) => ({ ...b }))

      if (a[j].value > a[j + 1].value) {
        a[j].state = "swapping"
        a[j + 1].state = "swapping"
        yield a.map((b) => ({ ...b }))
        const tmp = a[j].value
        a[j].value = a[j + 1].value
        a[j + 1].value = tmp
      }
      a[j].state = "default"
      a[j + 1].state = "default"
    }
    a[n - 1 - i].state = "sorted"
    yield a.map((b) => ({ ...b }))
  }
  a[0].state = "sorted"
  yield a.map((b) => ({ ...b }))
}

function* quickSortGen(arr: ArrayBar[]): Generator<Step> {
  const a = arr.map((b) => ({ ...b }))

  function* partition(lo: number, hi: number): Generator<Step, number> {
    const pivotVal = a[hi].value
    a[hi].state = "pivot"
    yield a.map((b) => ({ ...b }))
    let i = lo - 1
    for (let j = lo; j < hi; j++) {
      a[j].state = "comparing"
      yield a.map((b) => ({ ...b }))
      if (a[j].value <= pivotVal) {
        i++
        a[i].state = "swapping"
        a[j].state = "swapping"
        yield a.map((b) => ({ ...b }))
        const tmp = a[i].value
        a[i].value = a[j].value
        a[j].value = tmp
      }
      if (a[j].state !== "pivot") a[j].state = "default"
      if (a[i] && a[i].state !== "pivot") a[i].state = "default"
    }
    const tmp = a[i + 1].value
    a[i + 1].value = a[hi].value
    a[hi].value = tmp
    a[hi].state = "default"
    a[i + 1].state = "sorted"
    yield a.map((b) => ({ ...b }))
    return i + 1
  }

  function* qs(lo: number, hi: number): Generator<Step> {
    if (lo < hi) {
      const pi: number = yield* partition(lo, hi)
      yield* qs(lo, pi - 1)
      yield* qs(pi + 1, hi)
    } else if (lo === hi) {
      a[lo].state = "sorted"
      yield a.map((b) => ({ ...b }))
    }
  }

  yield* qs(0, a.length - 1)
}

function* binarySearchGen(arr: ArrayBar[], target: number): Generator<Step> {
  const a = arr.map((b) => ({ ...b }))
  let lo = 0
  let hi = a.length - 1

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2)
    // Mark search space
    for (let i = lo; i <= hi; i++) a[i].state = "searching"
    yield a.map((b) => ({ ...b }))

    a[mid].state = "comparing"
    yield a.map((b) => ({ ...b }))

    if (a[mid].value === target) {
      a[mid].state = "found"
      yield a.map((b) => ({ ...b }))
      return
    }
    // Reset
    for (let i = lo; i <= hi; i++) a[i].state = "default"
    if (a[mid].value < target) lo = mid + 1
    else hi = mid - 1
  }
  yield a.map((b) => ({ ...b }))
}

// ---- Algorithm info ----
const algoInfo: Record<Algorithm, { name: string; time: string; space: string; desc: string }> = {
  bubble: {
    name: "Bubble Sort",
    time: "O(n²)",
    space: "O(1)",
    desc: "Repeatedly steps through the list, compares adjacent elements, and swaps them if they are in the wrong order.",
  },
  quick: {
    name: "Quick Sort",
    time: "O(n log n) avg",
    space: "O(log n)",
    desc: "Picks a pivot element and partitions the array such that elements less than the pivot go left and greater go right.",
  },
  binary: {
    name: "Binary Search",
    time: "O(log n)",
    space: "O(1)",
    desc: "Efficiently finds a target value in a sorted array by repeatedly halving the search interval.",
  },
}

// ---- Main Component ----
export default function AlgorithmVisualizerPage() {
  const [algorithm, setAlgorithm] = useState<Algorithm>("bubble")
  const [arraySize, setArraySize] = useState(30)
  const [speed, setSpeed] = useState(50)
  const [bars, setBars] = useState<ArrayBar[]>(() => generateInitialArray(30))
  const [isRunning, setIsRunning] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [searchTarget, setSearchTarget] = useState("")
  const [stepCount, setStepCount] = useState(0)

  const runningRef = useRef(false)
  const pausedRef = useRef(false)
  const generatorRef = useRef<Generator<Step> | null>(null)

  // Sync refs
  useEffect(() => {
    pausedRef.current = isPaused
  }, [isPaused])

  const resetArray = useCallback(() => {
    runningRef.current = false
    setIsRunning(false)
    setIsPaused(false)
    setStepCount(0)
    generatorRef.current = null
    if (algorithm === "binary") {
      setBars(generateSortedArray(arraySize))
    } else {
      setBars(generateArray(arraySize))
    }
  }, [arraySize, algorithm])

  const shuffleArray = useCallback(() => {
    if (isRunning) return
    setStepCount(0)
    if (algorithm === "binary") {
      setBars(generateSortedArray(arraySize))
    } else {
      setBars(generateArray(arraySize))
    }
  }, [isRunning, arraySize, algorithm])

  // Handle algorithm change
  useEffect(() => {
    resetArray()
  }, [algorithm, arraySize, resetArray])

  const delay = useCallback((ms: number) => new Promise<void>((res) => setTimeout(res, ms)), [])

  const run = useCallback(async () => {
    if (runningRef.current && !pausedRef.current) return

    if (isPaused && generatorRef.current) {
      // Resume
      setIsPaused(false)
      pausedRef.current = false
      runningRef.current = true
      setIsRunning(true)

      const gen = generatorRef.current
      let result = gen.next()
      while (!result.done) {
        if (!runningRef.current) return
        while (pausedRef.current) {
          await delay(50)
          if (!runningRef.current) return
        }
        setBars(result.value)
        setStepCount((c) => c + 1)
        await delay(Math.max(5, 200 - speed * 2))
        result = gen.next()
      }

      runningRef.current = false
      setIsRunning(false)
      generatorRef.current = null
      return
    }

    // Fresh start
    let gen: Generator<Step>
    const currentBars = algorithm === "binary" ? generateSortedArray(arraySize) : generateArray(arraySize)
    setBars(currentBars)
    setStepCount(0)

    if (algorithm === "bubble") {
      gen = bubbleSortGen(currentBars)
    } else if (algorithm === "quick") {
      gen = quickSortGen(currentBars)
    } else {
      const target = searchTarget ? parseInt(searchTarget) : currentBars[Math.floor(currentBars.length / 2)].value
      gen = binarySearchGen(currentBars, target)
    }

    generatorRef.current = gen
    runningRef.current = true
    setIsRunning(true)
    setIsPaused(false)

    let result = gen.next()
    while (!result.done) {
      if (!runningRef.current) return
      while (pausedRef.current) {
        await delay(50)
        if (!runningRef.current) return
      }
      setBars(result.value)
      setStepCount((c) => c + 1)
      await delay(Math.max(5, 200 - speed * 2))
      result = gen.next()
    }

    runningRef.current = false
    setIsRunning(false)
    generatorRef.current = null
  }, [algorithm, arraySize, speed, isPaused, searchTarget, delay])

  const pause = useCallback(() => {
    setIsPaused(true)
    pausedRef.current = true
  }, [])

  const stop = useCallback(() => {
    runningRef.current = false
    setIsRunning(false)
    setIsPaused(false)
    generatorRef.current = null
  }, [])

  const info = algoInfo[algorithm]
  const barWidth = `${Math.max(100 / Math.max(bars.length, 1) - 0.5, 2).toFixed(3)}%`

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Algorithm Visualizer</h1>
              <p className="text-xs text-muted-foreground">Step-by-step visual execution</p>
            </div>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            Steps: {stepCount}
          </Badge>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* Algorithm Tabs */}
        <Tabs value={algorithm} onValueChange={(v) => setAlgorithm(v as Algorithm)}>
          <TabsList className="mb-6">
            <TabsTrigger value="bubble" disabled={isRunning}>
              <BarChart3 className="size-4" />
              Bubble Sort
            </TabsTrigger>
            <TabsTrigger value="quick" disabled={isRunning}>
              <GitMerge className="size-4" />
              Quick Sort
            </TabsTrigger>
            <TabsTrigger value="binary" disabled={isRunning}>
              <Search className="size-4" />
              Binary Search
            </TabsTrigger>
          </TabsList>

          {/* Shared visualization area */}
          <TabsContent value={algorithm} forceMount>
            {/* Controls */}
            <Card className="mb-6">
              <CardContent className="pt-6">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-end">
                  <div className="flex flex-1 flex-col gap-4 sm:flex-row">
                    <div className="flex-1">
                      <Label className="mb-2 block text-xs text-muted-foreground">
                        Array Size: {arraySize}
                      </Label>
                      <Slider
                        value={[arraySize]}
                        onValueChange={([v]) => setArraySize(v)}
                        min={10}
                        max={80}
                        step={1}
                        disabled={isRunning}
                      />
                    </div>
                    <div className="flex-1">
                      <Label className="mb-2 block text-xs text-muted-foreground">
                        Speed: {speed}%
                      </Label>
                      <Slider
                        value={[speed]}
                        onValueChange={([v]) => setSpeed(v)}
                        min={1}
                        max={100}
                        step={1}
                      />
                    </div>
                    {algorithm === "binary" && (
                      <div className="w-32">
                        <Label className="mb-2 block text-xs text-muted-foreground">
                          Search Target
                        </Label>
                        <Input
                          type="number"
                          placeholder="Auto"
                          value={searchTarget}
                          onChange={(e) => setSearchTarget(e.target.value)}
                          disabled={isRunning}
                          className="h-8"
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={shuffleArray}
                      disabled={isRunning}
                    >
                      <Shuffle className="size-4" />
                      Shuffle
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { stop(); resetArray() }}
                    >
                      <RotateCcw className="size-4" />
                      Reset
                    </Button>
                    {isRunning && !isPaused ? (
                      <Button size="sm" variant="secondary" onClick={pause}>
                        <Pause className="size-4" />
                        Pause
                      </Button>
                    ) : (
                      <Button size="sm" onClick={run}>
                        <Play className="size-4" />
                        {isPaused ? "Resume" : "Start"}
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Visualization */}
            <Card className="mb-6">
              <CardContent className="pt-6">
                <div className="flex items-end justify-center gap-px" style={{ height: 320 }}>
                  {bars.map((bar, i) => (
                    <div
                      key={i}
                      className={`rounded-t-sm transition-all duration-75 ${stateColors[bar.state]}`}
                      style={{
                        height: `${(bar.value / 100) * 100}%`,
                        width: barWidth,
                      }}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Legend + Info */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{info.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="mb-4 text-sm leading-relaxed text-muted-foreground">{info.desc}</p>
                  <div className="flex gap-4">
                    <div>
                      <span className="text-xs text-muted-foreground">Time</span>
                      <p className="font-mono text-sm font-semibold text-foreground">{info.time}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Space</span>
                      <p className="font-mono text-sm font-semibold text-foreground">{info.space}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Color Legend</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3">
                    {algorithm !== "binary" ? (
                      <>
                        <LegendItem color="bg-primary/60" label="Unsorted" />
                        <LegendItem color="bg-chart-2" label="Comparing" />
                        <LegendItem color="bg-chart-5" label="Swapping" />
                        <LegendItem color="bg-primary" label="Sorted" />
                        {algorithm === "quick" && (
                          <LegendItem color="bg-chart-4" label="Pivot" />
                        )}
                      </>
                    ) : (
                      <>
                        <LegendItem color="bg-primary/60" label="Default" />
                        <LegendItem color="bg-chart-5" label="Search Space" />
                        <LegendItem color="bg-chart-2" label="Checking Mid" />
                        <LegendItem color="bg-chart-2" label="Found" />
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className={`size-3 rounded-sm ${color}`} />
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )
}
