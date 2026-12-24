CREATE OR REPLACE FUNCTION public.apply_client_package()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.package IS DISTINCT FROM OLD.package THEN
    IF NEW.package = 'base' THEN NEW.monthly_fee := 279; NEW.pkg_video := 0;
    ELSIF NEW.package = 'vsl3' THEN NEW.monthly_fee := 576; NEW.pkg_video := 3;
    ELSIF NEW.package = 'vsl5' THEN NEW.monthly_fee := 774; NEW.pkg_video := 5;
    END IF;
  END IF;
  RETURN NEW;
END $function$;