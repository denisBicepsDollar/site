'use client'
import React from 'react';
import {cn} from '@site/ui/lib/utils';
import {
    Mail,
    MapPin,
    Phone,
    PlusIcon,
} from 'lucide-react';

const ICON_MAP = {
    mail: Mail,
    phone: Phone,
    map: MapPin,
} as const;


export function ContactScreen({
                                  title = 'Contact With Us',
                                  description = 'If you have any questions regarding our Services or need help, please fill out the form here. We do our best to respond within 1 business day.',
                                  contactInfo,
                                  className,
                                  formSectionClassName,
                                  children,
                                  ...props
                              }) {
    return (
        <div
            className={cn(
                'bg-card border relative grid h-full w-full grid-cols-[minmax(0,1fr)] shadow md:grid-cols-2 lg:grid-cols-3',
                className,
            )}
            {...props}
        >
            <PlusIcon className="absolute -top-3 -left-3 h-6 w-6"/>
            <PlusIcon className="absolute -top-3 -right-3 h-6 w-6"/>
            <PlusIcon className="absolute -bottom-3 -left-3 h-6 w-6"/>
            <PlusIcon className="absolute -right-3 -bottom-3 h-6 w-6"/>
            <div className="flex min-w-0 flex-col justify-between lg:col-span-2">
                <div className="relative h-full space-y-4 px-4 py-8 md:p-8">
                    <h1 className="text-3xl font-bold md:text-4xl lg:text-5xl">
                        {title}
                    </h1>
                    <p className="text-muted-foreground max-w-xl text-sm md:text-base lg:text-lg">
                        {description}
                    </p>
                    <div className="grid gap-4 md:grid md:grid-cols-2 lg:grid-cols-3">
                        {contactInfo?.map((info, index) => (
                            <ContactInfo key={index} {...info} />
                        ))}
                    </div>
                </div>
            </div>
            <div
                className={cn(
                    'bg-muted/40 flex h-full w-full items-center border-t p-5 md:col-span-1 md:border-t-0 md:border-l',
                    formSectionClassName,
                )}
            >
                {children}
            </div>
        </div>
    );
}

function ContactInfo({
                         icon,
                         label,
                         value,
                         className,
                         ...props
                     }) {
    const Icon = typeof icon === 'string' ? (ICON_MAP[icon] ?? Mail) : icon;
    return (
        <div className={cn('flex min-w-0 items-center gap-3 py-3', className)} {...props}>
            <div className="bg-muted/40 rounded-lg p-3">
                <Icon className="h-5 w-5"/>
            </div>
            <div className="min-w-0 break-words">
                <p className="font-medium">{label}</p>
                <p className="text-muted-foreground text-xs">{value}</p>
            </div>
        </div>
    );
}
