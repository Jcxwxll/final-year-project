// src/components/ui.tsx
import * as React from "react"

export function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ")
}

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

export function CardHeader({
                               className,
                               ...props
                           }: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div className={cx("border-b border-slate-200 px-4 py-3", className)} {...props} />
    )
}

export function CardTitle({
                              className,
                              ...props
                          }: React.HTMLAttributes<HTMLHeadingElement>) {
    return <h3 className={cx("text-base font-semibold", className)} {...props} />
}

export function CardContent({
                                className,
                                ...props
                            }: React.HTMLAttributes<HTMLDivElement>) {
    return <div className={cx("px-4 py-4", className)} {...props} />
}

export function Label({
                          className,
                          ...props
                      }: React.LabelHTMLAttributes<HTMLLabelElement>) {
    return <label className={cx("text-sm font-medium text-slate-700", className)} {...props} />
}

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
