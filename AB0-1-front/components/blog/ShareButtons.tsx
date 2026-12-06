'use client';

import React from 'react';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { Button } from '@/components/ui/button';
import { Facebook, Linkedin, Twitter, Share2, Link as LinkIcon, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { track } from '@/lib/analytics/lazy';
import { buildArticleLink } from '@/lib/blog/article-links';

interface ShareButtonsProps {
  title: string;
  slug: string;
}

export default function ShareButtons({ title, slug }: ShareButtonsProps) {
  const { locale } = useLocale();
  const copy = {
    'pt-BR': { share: 'Compartilhar', link: 'Copiar Link', success: 'Link copiado para a área de transferência!', error: 'Não foi possível copiar o link.' },
    'pt-PT': { share: 'Partilhar', link: 'Copiar ligação', success: 'Ligação copiada!', error: 'Não foi possível copiar a ligação.' },
    en: { share: 'Share', link: 'Copy link', success: 'Link copied!', error: 'Unable to copy link.' },
    es: { share: 'Compartir', link: 'Copiar enlace', success: '¡Enlace copiado!', error: 'No se pudo copiar el enlace.' },
    'zh-CN': { share: '分享', link: '复制链接', success: '链接已复制！', error: '无法复制链接。' },
  }[locale];
  const handleShare = async (platform: string) => {
    const link = buildArticleLink({
      slugOrId: slug,
      placement: 'share_button',
      source: platform,
      medium: platform === 'copy' ? 'internal' : 'social',
      campaign: 'blog_share',
      content: platform,
      term: slug,
      absolute: true
    });

    track('blog_social_share', {
      post_id: slug,
      post_title: title,
      platform: platform,
      element_type: 'button',
      action_type: 'click',
      internal_promotion: link.internalPromotion,
      link_url: link.url,
      ...link.utm
    });

    if (platform === 'copy') {
      try {
        await navigator.clipboard.writeText(link.url);
        toast.success(copy.success);
      } catch {
        toast.error(copy.error);
      }
      return;
    }

    const shareUrl = (() => {
      switch (platform) {
      case 'facebook':
        return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link.url)}`;
      case 'twitter':
        return `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(link.url)}`;
      case 'linkedin':
        return `https://www.linkedin.com/shareArticle?mini=true&url=${encodeURIComponent(link.url)}&title=${encodeURIComponent(title)}`;
      case 'whatsapp':
        return `https://api.whatsapp.com/send?text=${encodeURIComponent(title + ' ' + link.url)}`;
      default:
        return '';
      }
    })();

    if (shareUrl) window.open(shareUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div role="group" aria-label={copy.share} data-testid="article-share-actions" className="flex min-w-0 flex-nowrap items-center gap-1 sm:gap-2">
      <span aria-hidden="true" className="hidden shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-slate-500 sm:flex">
        <Share2 aria-hidden="true" className="h-5 w-5" />
        {copy.share}:
      </span>
      
      <Button variant="outline" size="icon" type="button" className="h-11 w-11 shrink-0 rounded-full shadow-none max-sm:min-h-[44px] max-sm:min-w-[44px] hover:text-[#0077b5] hover:border-[#0077b5]" onClick={() => handleShare('linkedin')}>
        <Linkedin aria-hidden="true" className="h-5 w-5" />
        <span className="sr-only">LinkedIn</span>
      </Button>

      <Button variant="outline" size="icon" type="button" className="h-11 w-11 shrink-0 rounded-full shadow-none max-sm:min-h-[44px] max-sm:min-w-[44px] hover:text-[#1877f2] hover:border-[#1877f2]" onClick={() => handleShare('facebook')}>
        <Facebook aria-hidden="true" className="h-5 w-5" />
        <span className="sr-only">Facebook</span>
      </Button>

      <Button variant="outline" size="icon" type="button" className="h-11 w-11 shrink-0 rounded-full shadow-none max-sm:min-h-[44px] max-sm:min-w-[44px] hover:text-[#1da1f2] hover:border-[#1da1f2]" onClick={() => handleShare('twitter')}>
        <Twitter aria-hidden="true" className="h-5 w-5" />
        <span className="sr-only">Twitter</span>
      </Button>

      <Button variant="outline" size="icon" type="button" className="h-11 w-11 shrink-0 rounded-full shadow-none max-sm:min-h-[44px] max-sm:min-w-[44px] hover:text-[#25d366] hover:border-[#25d366]" onClick={() => handleShare('whatsapp')}>
        <MessageCircle aria-hidden="true" className="h-5 w-5" />
        <span className="sr-only">WhatsApp</span>
      </Button>

      <Button variant="outline" size="icon" type="button" className="h-11 w-11 shrink-0 rounded-full shadow-none max-sm:min-h-[44px] max-sm:min-w-[44px] hover:bg-slate-100" onClick={() => handleShare('copy')}>
        <LinkIcon aria-hidden="true" className="h-5 w-5" />
        <span className="sr-only">{copy.link}</span>
      </Button>
    </div>
  );
}
