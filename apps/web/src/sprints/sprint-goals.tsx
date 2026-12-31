import { useEffect, useRef, useState } from "react"
import { PlusIcon, TargetIcon, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { CommitInput } from "@/budget/cell-input"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useCreateGoal, useDeleteGoal, useSprintGoals, useUpdateGoal } from "@/sprints/use-goals"

const GOAL_MAX_LENGTH = 200

type SprintGoalsProps = {
  sprintId: string
  editing: boolean
  onEdit: () => void
}

/** The promises of the sprint. Always on screen; written and changed in planning mode. */
export function SprintGoals({ sprintId, editing, onEdit }: SprintGoalsProps) {
  const { t } = useTranslation()
  const { data: goals = [], isPending } = useSprintGoals(sprintId)
  const create = useCreateGoal()
  const update = useUpdateGoal()
  const remove = useDeleteGoal()
  const [createdId, setCreatedId] = useState<string | null>(null)
  const createdRef = useRef<HTMLInputElement>(null)

  // The new goal has a template name; it is selected, so typing replaces it.
  useEffect(() => {
    if (createdId) {
      createdRef.current?.focus()
      createdRef.current?.select()
    }
  }, [createdId])

  function addGoal() {
    create.mutate(
      { sprintId, name: t("sprints.newGoal") },
      { onSuccess: (goal) => setCreatedId(goal.id!) }
    )
  }

  return (
    <section
      aria-label={t("sprints.goals")}
      className="flex min-h-10 items-start gap-3 bg-background py-2"
    >
      <TargetIcon className="mt-1 size-4 shrink-0 text-primary" />
      {editing ? (
        <div className="flex max-w-3xl min-w-0 flex-1 flex-col gap-1">
          {goals.map((goal) => (
            <div key={goal.id} className="flex items-center gap-1">
              <CommitInput
                ref={goal.id === createdId ? createdRef : undefined}
                maxLength={GOAL_MAX_LENGTH}
                aria-label={t("sprints.goal")}
                className="h-7 font-medium"
                value={goal.name ?? ""}
                onCommit={async (name) => {
                  if (name.trim()) {
                    await update.mutateAsync({ goal, name: name.trim() })
                  }
                }}
              />
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={t("sprints.removeGoal")}
                onClick={() => remove.mutate(goal.id!)}
              >
                <XIcon />
              </Button>
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            className="self-start text-muted-foreground"
            disabled={create.isPending}
            onClick={addGoal}
          >
            {create.isPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <PlusIcon data-icon="inline-start" />
            )}
            {t("sprints.addGoal")}
          </Button>
        </div>
      ) : goals.length > 0 ? (
        <ul className="flex min-w-0 flex-1 flex-wrap gap-x-8 gap-y-1">
          {goals.map((goal) => (
            <li key={goal.id} className="text-sm leading-6 font-medium break-words">
              {goal.name}
            </li>
          ))}
        </ul>
      ) : isPending ? null : (
        <button
          type="button"
          className="rounded-sm text-sm leading-6 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30"
          onClick={onEdit}
        >
          {t("sprints.noGoals")}
        </button>
      )}
    </section>
  )
}
