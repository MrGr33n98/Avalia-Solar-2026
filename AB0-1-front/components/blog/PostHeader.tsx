'use client';

import * as React from 'react';
import { useLocalizedContent } from '@/hooks/useLocalizedContent';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { Clock, Bookmark } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { Article } from '@/types/article';
import { getFullImageUrl } from '@/utils/image';
import { track } from '@/lib/analytics/lazy';
import { getSessionId } from '@/lib/analytics/session';
import ShareButtons from './ShareButtons';

interface PostHeaderProps {
  article: Article;
}

export function PostHeader({ article }: PostHeaderProps) {
  const { locale, messages } = useLocale();
  const fields = useLocalizedContent({ resource: 'articles', id: article.id });
  const title = fields?.title || article.title;
  const copy = {
    'pt-BR': { missing: 'Data indisponível', reading: 'min de leitura', save: 'Salvar neste dispositivo', remove: 'Remover dos salvos neste dispositivo', error: 'Não foi possível salvar neste dispositivo' },
    'pt-PT': { missing: 'Data indisponível', reading: 'min de leitura', save: 'Guardar neste dispositivo', remove: 'Remover dos guardados neste dispositivo', error: 'Não foi possível guardar neste dispositivo' },
    en: { missing: 'Date unavailable', reading: 'min read', save: 'Save on this device', remove: 'Remove from saved on this device', error: 'Unable to save on this device' },
    es: { missing: 'Fecha no disponible', reading: 'min de lectura', save: 'Guardar en este dispositivo', remove: 'Eliminar de guardados en este dispositivo', error: 'No se pudo guardar en este dispositivo' },
    'zh-CN': { missing: '日期不可用', reading: '分钟阅读', save: '保存到此设备', remove: '从此设备移除', error: '无法保存到此设备' },
  }[locale];
  const date = new Date(article.published_at || article.published_date || '');
  const publishedDate = Number.isNaN(date.getTime())
    ? copy.missing
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(date);

  const authorName = article.author_name || article.author?.name || 'Avalia Solar';
  const slugOrId = article.slug || String(article.id);
  const bookmarkKey = `avalia.blog.saved.${article.id}`;
  const [saved, setSaved] = React.useState(false);
  React.useEffect(() => {
    try { setSaved(localStorage.getItem(bookmarkKey) === '1'); } catch { setSaved(false); }
  }, [bookmarkKey]);
  const toggleSaved = () => {
    try {
      const next = localStorage.getItem(bookmarkKey) !== '1';
      if (next) localStorage.setItem(bookmarkKey, '1');
      else localStorage.removeItem(bookmarkKey);
      setSaved(next);
    } catch { toast.error(copy.error); }
  };
  const author = article.author as (Article['author'] & { avatar_photo_url?: string | null }) | undefined;
  const avatar = article.author_avatar_url || author?.avatar_photo_url || author?.avatar_url;
  const authorAvatarUrl = avatar ? getFullImageUrl(avatar) : null;
  const initials = authorName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  
  // Calculate read time based on word count (avg 200 wpm)
  const wordCount = article.content ? article.content.replace(/<[^>]*>/g, '').split(/\s+/).length : 0;
  const readTime = article.reading_time_minutes || Math.ceil(wordCount / 200);

  React.useEffect(() => {
    track('blog_post_view', {
      post_id: article.id,
      post_title: article.title,
      post_slug: article.slug,
      category_name: article.category?.name,
      category_id: article.category?.id,
      author_name: authorName,
      word_count: wordCount,
      read_time_minutes: readTime,
      occurrence_key: `blog_view:${getSessionId()}:${article.id}`,
      view_type: 'unique_article_view',
      surface: 'public',
      event_kind: 'exposure',
    }, {
      critical: true,
      occurrenceKey: `blog_view:${getSessionId()}:${article.id}`,
      dedupeTtlMs: 24 * 60 * 60 * 1000,
    });
  }, [article.id, article.title, article.slug, article.category?.name, article.category?.id, authorName, wordCount, readTime]);

  return (
    <header data-testid="article-header" className="min-w-0 space-y-3 mb-4 md:space-y-4 md:mb-6">
      <Breadcrumb>
        <BreadcrumbList className="flex-nowrap gap-1 text-xs sm:gap-2">
          <BreadcrumbItem>
            <BreadcrumbLink href="/">{messages.home}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href="/blog">Blog</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          {article.category && (
            <>
              <BreadcrumbItem className="hidden sm:inline-flex min-w-0">
                <BreadcrumbLink className="truncate" href={`/blog?category=${article.category.id}`}>{article.category.name}</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block shrink-0" />
            </>
          )}
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="truncate">{title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="space-y-3 md:space-y-4">
        {article.category && (
          <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20 text-xs py-1 px-2.5 md:text-sm">
            {article.category.name}
          </Badge>
        )}
        
        <h1 className="text-[28px] sm:text-[32px] md:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.15] [overflow-wrap:anywhere] [text-wrap:balance]">
          {title}
        </h1>
        {fields?.excerpt && <p lang={locale} className="text-base leading-relaxed text-slate-600 md:text-lg">{fields.excerpt}</p>}

        <div data-testid="article-author" className="flex min-w-0 items-center gap-2 pt-1 md:pt-2">
          <Avatar className="h-9 w-9 shrink-0 md:h-10 md:w-10">
            <AvatarImage src={authorAvatarUrl || ''} alt="" className="object-cover object-top" />
            <AvatarFallback className="bg-slate-100 text-xs font-semibold text-slate-600">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 text-sm">
            <p className="break-words font-semibold leading-tight text-slate-900">{authorName}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 md:text-sm">
              <span suppressHydrationWarning>{publishedDate}</span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1 whitespace-nowrap">
                <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                {readTime} {copy.reading}
              </span>
            </div>
          </div>
        </div>

        <div data-testid="article-actions" className="flex min-w-0 flex-nowrap items-center gap-1 border-b border-slate-100 pt-1 pb-3 md:pb-4">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="icon" aria-label={saved ? copy.remove : copy.save} aria-pressed={saved} onClick={toggleSaved} className="h-11 w-11 shrink-0 max-sm:min-h-[44px] max-sm:min-w-[44px] text-slate-500 hover:text-primary">
                  <Bookmark aria-hidden="true" className={saved ? 'h-5 w-5 fill-current text-primary' : 'h-5 w-5'} />
                </Button>
              </TooltipTrigger>
              <TooltipContent><p>{saved ? copy.remove : copy.save}</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <span aria-hidden="true" className="hidden h-5 w-px shrink-0 bg-slate-200 sm:block" />
          <ShareButtons title={title} slug={slugOrId} />
        </div>
      </div>
    </header>
  );
}
