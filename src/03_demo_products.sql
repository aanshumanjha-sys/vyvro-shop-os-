-- Next Gen Store demo products (daam demo hain)
begin;
update public.stores set whatsapp='7050091848', phone='7050091848',
  tagline='Jewellery aur accessories', brand_color='#7a1f2b' where slug='nextgenstore';

insert into public.products (store_id,name,category,price,mrp,stock,description,image_url,created_at)
select s.id, v.name, v.cat, v.price, v.mrp, 5, v.info, v.img, now() - v.n * interval '1 second'
from public.stores s, (values
  (1,'Silver Look Flower Necklace Set','Necklace Set',399,699,'Phool design necklace aur earrings.','/demo/p01.jpg'),
  (2,'Layered Stone Necklace Set','Necklace Set',549,999,'Kai lehar wala stone necklace aur earrings.','/demo/p02.jpg'),
  (3,'Rose Gold Look Pearl Drop Set','Necklace Set',649,1199,'Phool design necklace aur earrings, moti jaisi drop.','/demo/p03.jpg'),
  (4,'Rose Gold Look Flower Stone Set','Necklace Set',599,1099,'Phool pendant necklace aur drop earrings.','/demo/p04.jpg'),
  (5,'Silver Look Payal, Beads Design','Payal',199,349,'Photo mein 2 design. Daam ek design ka; design WhatsApp par batayein.','/demo/p05.jpg'),
  (6,'Ghungroo aur Black Stone Payal','Payal',249,449,'Photo mein 2 design. Daam ek jodi ka.','/demo/p06.jpg'),
  (7,'Braided aur Beads Payal','Payal',249,449,'Photo mein 2 design. Daam ek jodi ka.','/demo/p07.jpg'),
  (8,'Black Beads aur Chain Payal','Payal',229,399,'Photo mein 2 design. Daam ek jodi ka.','/demo/p08.jpg'),
  (9,'Meena Colour Ghungroo Payal','Payal',279,499,'Photo mein 2 design. Daam ek jodi ka.','/demo/p09.jpg'),
  (10,'Golden Choker Set with Maang Tikka','Necklace Set',699,1299,'Necklace, earrings aur maang tikka.','/demo/p11.jpg'),
  (11,'Golden Flower Necklace Set with Tikka','Necklace Set',749,1399,'Phool design necklace, earrings aur maang tikka.','/demo/p13.jpg'),
  (12,'Golden Meenakari Necklace Set','Necklace Set',749,1399,'Hare-laal meena kaam, earrings aur maang tikka.','/demo/p14.jpg'),
  (13,'Golden Mangalsutra with Jhumka','Mangalsutra',499,899,'Kaale moti, golden pendant aur jhumka.','/demo/p15.jpg'),
  (14,'Kundan Look Black Beads Bridal Set','Necklace Set',899,1699,'Choker, earrings aur maang tikka.','/demo/p16.jpg'),
  (15,'Vati Design Mangalsutra','Mangalsutra',249,449,'Patli kaale moti ki chain, do vati pendant.','/demo/p17.jpg'),
  (16,'Green Drop Pendant Mangalsutra','Mangalsutra',299,549,'Kaale moti aur golden look pendant.','/demo/p18.jpg'),
  (17,'Double Line Mangalsutra','Mangalsutra',449,799,'Do ladi kaale moti, bada golden look pendant.','/demo/p19.jpg'),
  (18,'Butterfly Hair Clip','Hair Clip',149,299,'Photo mein 2 design. Daam ek piece ka.','/demo/p20.jpg')
) as v(n,name,cat,price,mrp,info,img)
where s.slug='nextgenstore'
  and not exists (select 1 from public.products p where p.store_id=s.id and p.image_url=v.img);
commit;
