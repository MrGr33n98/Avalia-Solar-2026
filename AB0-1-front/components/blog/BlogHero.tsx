'use client';

import * as React from 'react';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { openQuoteWizard } from '@/lib/quote-wizard';

/**
 * BlogHero - Seção Hero do Blog com tipografia editorial no padrão Stripe
 * e preservação integral dos gatilhos de conversão e cotação do Avalia Solar.
 */
export function BlogHero() {
  return (
    <div>
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative">

          {/* Lado esquerdo: título editorial + CTAs de conversão */}
          <div className="min-w-0 md:w-[55%] max-w-2xl relative z-10">
            <p className="mb-2 text-xs font-semibold text-[#155EEF]">Blog Avalia Solar</p>

            <h1 className="text-[28px] sm:text-3xl lg:text-[40px] font-bold text-[#101114] leading-[1.15] tracking-tight [text-wrap:balance]">
              Energia solar, economia e mobilidade elétrica
            </h1>

            <p className="mt-2 text-sm sm:text-base text-[#667085] max-w-lg leading-5 sm:leading-6 font-normal [text-wrap:pretty]">
              Guias, análises e comparativos sobre energia solar, armazenamento e mobilidade elétrica.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                className="bg-[#FFD21F] hover:bg-[#F5C814] text-[#101114] font-semibold rounded-lg px-3 h-11 transition-colors border border-[#F0C51E]"
                onClick={() => openQuoteWizard({ source: 'blog_hero' })}
              >
                Simular Economia
                <ArrowRight className="w-4 h-4 ml-1.5 text-[#101114]" aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg border-[#E8EAED] bg-white text-[#101114] font-semibold px-3 h-11 hover:bg-slate-50 hover:border-slate-300 transition-colors"
                asChild
              >
                <a href="/blog?category=guias">Explorar Guias</a>
              </Button>
            </div>
          </div>

          {/* Lado direito: imagem editorial com cantos suaves */}
          <div
            className="hidden md:block relative flex-1 h-[200px] lg:h-[240px] overflow-hidden rounded-lg border border-[#E8EAED]"
            aria-hidden="true"
          >
            <Image
              src="/images/hero-banner-avalia-solar-v1.png"
              alt="Casa com energia solar e carro elétrico"
              fill
              sizes="(max-width: 1280px) 50vw, 640px"
              className="object-cover object-center"
            />
          </div>

        </div>
      </div>
    </div>
  );
}
