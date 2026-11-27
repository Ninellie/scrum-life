import { useState, type FormEvent } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import { ApiError } from "@/api/api-error"
import { useLogin, useRegister } from "@/auth/use-auth"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

type AuthMode = "login" | "register"

function toFieldMessages(messages: string[] | undefined) {
  return messages?.map((message) => ({ message }))
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const { t } = useTranslation()
  const [userName, setUserName] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  const login = useLogin()
  const register = useRegister()
  const mutation = mode === "login" ? login : register
  const error = mutation.error instanceof ApiError ? mutation.error : null
  const fieldErrors = error?.fieldErrors ?? {}
  const hasFieldErrors = Object.keys(fieldErrors).length > 0
  const isRegister = mode === "register"

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isRegister) {
      register.mutate({ userName, password, confirmPassword })
      return
    }

    login.mutate({ userName, password })
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-xl">
          {t(isRegister ? "auth.registerTitle" : "auth.loginTitle")}
        </CardTitle>
        <CardDescription>
          {t(isRegister ? "auth.registerDescription" : "auth.loginDescription")}
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent>
          <FieldGroup>
            {error && !hasFieldErrors ? (
              <Alert variant="destructive">
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            ) : null}

            <Field data-invalid={Boolean(fieldErrors.userName)}>
              <FieldLabel htmlFor="userName">{t("auth.userName")}</FieldLabel>
              <Input
                id="userName"
                name="userName"
                autoComplete="username"
                value={userName}
                onChange={(event) => setUserName(event.target.value)}
                aria-invalid={Boolean(fieldErrors.userName)}
                required
              />
              <FieldError errors={toFieldMessages(fieldErrors.userName)} />
            </Field>

            <Field data-invalid={Boolean(fieldErrors.password)}>
              <FieldLabel htmlFor="password">{t("auth.password")}</FieldLabel>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete={isRegister ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                required
              />
              <FieldError errors={toFieldMessages(fieldErrors.password)} />
            </Field>

            {isRegister ? (
              <Field data-invalid={Boolean(fieldErrors.confirmPassword)}>
                <FieldLabel htmlFor="confirmPassword">
                  {t("auth.confirmPassword")}
                </FieldLabel>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  required
                />
                <FieldError
                  errors={toFieldMessages(fieldErrors.confirmPassword)}
                />
              </Field>
            ) : null}
          </FieldGroup>
        </CardContent>
        <CardFooter className="mt-6 flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? <Spinner data-icon="inline-start" /> : null}
            {t(isRegister ? "auth.registerSubmit" : "auth.loginSubmit")}
          </Button>
          <Button variant="link" asChild>
            <Link to={isRegister ? "/login" : "/register"}>
              {t(isRegister ? "auth.toLogin" : "auth.toRegister")}
            </Link>
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
