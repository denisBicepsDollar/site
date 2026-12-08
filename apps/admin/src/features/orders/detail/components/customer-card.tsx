import {CreditCard, UserRound} from "lucide-react"

import {CardContent} from "@site/ui/card"
import {Separator} from "@site/ui/separator"
import {
    SectionCard,
    SectionCardHeader,
} from "@/shared/ui/sections/section-card.tsx"
import {StatusBadge} from "@/shared/ui/display/status-badge.tsx"

export function CustomerPaymentCard({customer, payment}) {
    const paymentStatus = payment.status.toLowerCase()

    const paymentTone = paymentStatus.includes("оплач")
        ? "success"
        : paymentStatus.includes("отмен")
            ? "danger"
            : "warning"

    return (
        <SectionCard radius={20} className="min-w-0">
            <SectionCardHeader title="Покупатель и оплата" className="sm:px-5"/>

            <CardContent
                className="grid gap-4 px-4 pb-4 sm:px-5">
                {/* Покупатель */}
                <section className="flex min-w-0 items-center gap-3">
                    <div className="min-w-0">
                        <div
                            className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                            <UserRound aria-hidden="true" className="size-3.5"/>
                            Покупатель
                        </div>
                        <p className="break-words text-[13px] font-semibold text-[#1C1C1E] dark:text-white">
                            {customer.name}
                        </p>
                        <p className="mt-1 break-all text-xs text-[#6E6E73] dark:text-[#AEAEB2]">
                            {customer.phone}
                        </p>
                        <p className="break-all text-xs text-[#8E8E93] dark:text-[#98989D]">
                            {customer.email}
                        </p>
                    </div>
                </section>

                <Separator className="bg-[#E5E5EA] dark:bg-[#38383A]"/>

                {/* Оплата */}
                <section className="flex min-w-0 flex-col gap-2">
                    <div
                        className="flex items-center gap-1.5 text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                        <CreditCard aria-hidden="true" className="size-3.5"/>
                        Оплата
                    </div>

                    <p className="text-[13px] font-medium text-[#1C1C1E] dark:text-[#F2F2F7]">
                        {payment.method}
                    </p>

                    <StatusBadge tone={paymentTone} className="w-fit">
                        {payment.status}
                    </StatusBadge>
                </section>
            </CardContent>
        </SectionCard>
    )
}