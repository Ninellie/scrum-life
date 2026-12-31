import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import {
  DEFAULT_GRAPH_PHYSICS,
  type GraphPhysicsNumericKey,
  type GraphPhysicsSettings,
} from "@/projects/graph-physics"

type SliderConfig = {
  key: GraphPhysicsNumericKey
  min: number
  max: number
  step: number
  labelKey: string
  format: (value: number) => string
}

const PHYSICS_SLIDERS: SliderConfig[] = [
  {
    key: "chargeStrength",
    min: -800,
    max: 0,
    step: 5,
    labelKey: "projects.physics.chargeStrength",
    format: (value) => value.toFixed(0),
  },
  {
    key: "linkDistance",
    min: 5,
    max: 200,
    step: 1,
    labelKey: "projects.physics.linkDistance",
    format: (value) => value.toFixed(0),
  },
  {
    key: "linkStrength",
    min: 0,
    max: 1,
    step: 0.01,
    labelKey: "projects.physics.linkStrength",
    format: (value) => value.toFixed(2),
  },
  {
    key: "centerStrength",
    min: 0,
    max: 1,
    step: 0.01,
    labelKey: "projects.physics.centerStrength",
    format: (value) => value.toFixed(2),
  },
  {
    key: "baseNodeRadius",
    min: 1,
    max: 20,
    step: 0.5,
    labelKey: "projects.physics.baseNodeRadius",
    format: (value) => value.toFixed(1),
  },
  {
    key: "degreeScale",
    min: 0,
    max: 0.3,
    step: 0.005,
    labelKey: "projects.physics.degreeScale",
    format: (value) => value.toFixed(3),
  },
]

const ANIMATION_SLIDERS: SliderConfig[] = [
  {
    key: "revealDurationSeconds",
    min: 4,
    max: 180,
    step: 1,
    labelKey: "projects.physics.revealDurationSeconds",
    format: (value) => `${value.toFixed(0)}s`,
  },
  {
    key: "labelZoomMultiplier",
    min: 0.25,
    max: 4,
    step: 0.05,
    labelKey: "projects.physics.labelZoomMultiplier",
    format: (value) => `${value.toFixed(2)}×`,
  },
]

type GraphPhysicsPanelProps = {
  settings: GraphPhysicsSettings
  onChange: (settings: GraphPhysicsSettings) => void
  onReplayReveal?: () => void
}

function SliderList({
  sliders,
  settings,
  onChange,
}: {
  sliders: SliderConfig[]
  settings: GraphPhysicsSettings
  onChange: (settings: GraphPhysicsSettings) => void
}) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-3">
      {sliders.map((slider) => {
        const value = settings[slider.key]
        return (
          <div key={slider.key} className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">
              {t(slider.labelKey)}
            </Label>
            <div className="flex items-center gap-2">
              <span className="min-w-[3ch] flex-none text-right text-sm text-foreground tabular-nums">
                {slider.format(value)}
              </span>
              <Slider
                min={slider.min}
                max={slider.max}
                step={slider.step}
                value={[value]}
                onValueChange={([next]) => {
                  onChange({
                    ...settings,
                    [slider.key]: next ?? value,
                  })
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function GraphPhysicsPanel({
  settings,
  onChange,
  onReplayReveal,
}: GraphPhysicsPanelProps) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col">
      <SliderList
        sliders={PHYSICS_SLIDERS}
        settings={settings}
        onChange={onChange}
      />
      <Separator className="my-3" />
      <SliderList
        sliders={ANIMATION_SLIDERS}
        settings={settings}
        onChange={onChange}
      />
      <Separator className="my-3" />
      <div className="flex items-center gap-2">
        <Checkbox
          id="projects-graph-enable-node-drag"
          checked={settings.enableNodeDrag}
          onCheckedChange={(checked) => {
            onChange({
              ...settings,
              enableNodeDrag: checked === true,
            })
          }}
        />
        <Label
          htmlFor="projects-graph-enable-node-drag"
          className="font-normal text-muted-foreground"
        >
          {t("projects.physics.enableNodeDrag")}
        </Label>
      </div>
      <div className="mt-4 flex flex-col gap-2">
        {onReplayReveal ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            onClick={onReplayReveal}
          >
            {t("projects.physics.replayReveal")}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => onChange({ ...DEFAULT_GRAPH_PHYSICS })}
        >
          {t("projects.physics.reset")}
        </Button>
      </div>
    </div>
  )
}
