/**
 * ui.tsx - Reusable UI primitive components.
 *
 * A lightweight component library providing styled building blocks
 * used across the auth pages (LoginPage, RegisterPage). These wrap
 * raw HTML elements with consistent Tailwind utility classes.
 *
 */

import * as React from "react"

export function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ")
}

/** Card container - rounded border with subtle shadow. */
export function Card({
                         className,
                         ...props
                     }: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cx(
                "rounded-xl border border-slate-200 bg-white shadow-sm",
                className
            )}
            {...props}
        />
    )
}

/** Card header - bordered bottom section for titles. */
export function CardHeader({
                               className,
                               ...props
                           }: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div className={cx("border-b border-slate-200 px-4 py-3", className)} {...props} />
    )
}

/** Card title - semibold heading inside a CardHeader. */
export function CardTitle({
                              className,
                              ...props
                          }: React.HTMLAttributes<HTMLHeadingElement>) {
    return <h3 className={cx("text-base font-semibold", className)} {...props} />
}

/** Card content - padded body area below the header. */
export function CardContent({
                                className,
                                ...props
                            }: React.HTMLAttributes<HTMLDivElement>) {
    return <div className={cx("px-4 py-4", className)} {...props} />
}

/** Form field label - small, medium-weight text above an input. */
export function Label({
                          className,
                          ...props
                      }: React.LabelHTMLAttributes<HTMLLabelElement>) {
    return <label className={cx("text-sm font-medium text-slate-700", className)} {...props} />
}

/**
 * Styled text input with focus ring and disabled states.
 * Accepts all standard HTML input attributes via props spread.
 */
export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <input
            {...props}
            className={cx(
                "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm",
                "shadow-sm outline-none",
                "focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10",
                "disabled:cursor-not-allowed disabled:bg-slate-50",
                props.className
            )}
        />
    )
}

/**
 * Styled button with three visual variants:
 *   - "primary": Dark background (slate-900), white text - main actions
 *   - "secondary": Light background (slate-100), dark text - secondary actions
 *   - "danger": Red background (rose-600), white text - destructive actions
 *
 * All variants include disabled styling and cursor changes.
 */
export function Button({
                           className,
                           variant = "primary",
                           ...props
                       }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "primary" | "secondary" | "danger"
}) {
    const base =
        "inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition shadow-sm"
    const styles =
        variant === "primary"
            ? "bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-400"
            : variant === "secondary"
                ? "bg-slate-100 text-slate-900 hover:bg-slate-200 disabled:bg-slate-100"
                : "bg-rose-600 text-white hover:bg-rose-500 disabled:bg-rose-300"

    return (
        <button
            {...props}
            className={cx(base, styles, "disabled:cursor-not-allowed", className)}
        />
    )
}

/**
 * Alert/status message box with colour-coded variants:
 *   - "error": Rose/red border and background - validation errors, failures
 *   - "success": Emerald/green - confirmation messages
 *   - "info": Neutral slate - informational notices
 */
export function Alert({
                          kind,
                          children,
                      }: {
    kind: "error" | "info" | "success"
    children: React.ReactNode
}) {
    const cls =
        kind === "error"
            ? "border-rose-200 bg-rose-50 text-rose-900"
            : kind === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-slate-200 bg-slate-50 text-slate-900"

    return (
        <div className={cx("rounded-lg border px-3 py-2 text-sm", cls)}>{children}</div>
    )
}